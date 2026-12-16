"""Evaluate the ayudas finder against the golden set (offline by default).

    python3 scripts/eval_ayudas.py                       # report only
    python3 scripts/eval_ayudas.py --gate                # exit 1 if ship gate fails
    python3 scripts/eval_ayudas.py --verify --fake-llm   # include verifier stage, offline

See evals/ayudas/README.md.
"""

import argparse
import inspect
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from evals.ayudas import dataset  # noqa: E402
from evals.ayudas.metrics import Prediction, compute_metrics, effective_tier, ship_gate  # noqa: E402

EVAL_TODAY = date(2026, 12, 1)


def _run_filter(conv, clients, today, requirements, notes: set[str]):
    """Call ayudas_filter with whatever kwargs the installed signature supports."""
    from matching.ayudas_filter import ayudas_filter

    params = inspect.signature(ayudas_filter).parameters
    kwargs = {"today": today}
    if "requirements" in params:
        kwargs["requirements"] = requirements
    elif requirements is not None:
        notes.add("filter has no 'requirements' kwarg: requirements JSON ignored")
    if "include_discarded" in params:
        kwargs["include_discarded"] = True
    else:
        notes.add("filter has no 'include_discarded' kwarg: absent pairs are treated as descartada")
    try:
        return ayudas_filter(conv, clients, **kwargs)
    except TypeError as exc:  # signature moved under us; retry minimal
        notes.add(f"filter TypeError ({exc}); retried with today only")
        return ayudas_filter(conv, clients, today=today)


def _fake_llm(system: str, user: str, max_tokens: int, schema):
    """Offline stand-in for the verifier LLM: always 'confirma'. Smoke-tests plumbing only."""
    return {"verdict": "confirma", "reasons": [], "contradicted_check_keys": [], "missing_info": []}, {}


def run(golden_path, clients_path, calls_dir, today, verify=False, fake_llm=False):
    labels = dataset.read_golden(golden_path)
    clients_by_id = dataset.build_clients(dataset.read_clients_raw(clients_path))
    uuid_to_id = {c.id: cid for cid, c in clients_by_id.items()}
    notes: set[str] = set()

    verify_fn = None
    if verify:
        try:
            from matching.aid_verifier import verify_match as verify_fn  # type: ignore
        except ImportError:
            notes.add("--verify requested but matching.aid_verifier is not importable: skipped")

    from matching.models import CallRequirements

    predictions: dict[tuple[str, str], Prediction] = {}
    call_ids = sorted({row["call_id"] for row in labels})
    client_list = list(clients_by_id.values())
    for call_id in call_ids:
        conv, _text, reqs = dataset.load_call(call_id, calls_dir)
        for client, match in _run_filter(conv, client_list, today, reqs, notes):
            tier = getattr(match, "tier", "por_verificar")
            verdict = None
            if verify_fn is not None and tier == "compatible":
                req_arg = reqs or CallRequirements(codigo_bdns=conv.codigo_bdns, complete=False)
                v = verify_fn(conv, client, match, req_arg, llm=_fake_llm if fake_llm else None)
                verdict = v.verdict
            predictions[(call_id, uuid_to_id[client.id])] = Prediction(tier, verdict)
    return labels, predictions, compute_metrics(predictions, labels), sorted(notes)


def _pct(x):
    return "n/a" if x is None else f"{x:.1%}"


def print_report(m: dict, gate, notes: list[str]) -> None:
    c = m["compatible"]
    print("=== Evaluacion de ayudas / Ayudas eval ===")
    print(f"Pares etiquetados: {m['n_labelled']} (elegible {m['n_eligible']}, no_elegible {m['n_not_eligible']}, incierto {m['n_incierto']})")
    print(f"Precision 'compatible' (excl. incierto): {_pct(m['precision_compatible'])}  "
          f"TP={c['true_positive']} FP={c['false_positive']} incierto={c['incierto']}  IC95%={m['precision_ci95'] and [round(x, 2) for x in m['precision_ci95']]}")
    print(f"Recall elegibles en compatible: {_pct(m['recall_compatible'])} | en compatible+por_verificar: {_pct(m['recall_surfaced'])}")
    print(f"Cobertura (pares con prediccion): {_pct(m['coverage'])} | negativos descartados: {_pct(m['negatives_rejected_rate'])}")
    print(f"por_verificar: n={m['por_verificar']['n']} -> {m['por_verificar']['by_label']}")
    print(f"Oportunidades perdidas (elegible y descartada): {len(m['missed_opportunities'])} (leak {_pct(m['leak_rate'])})")
    for r in m["missed_opportunities"]:
        print(f"   MISSED {r['call_id']} x {r['client_id']} [{r['reason']}] {r['notes']}")
    print("Falsos positivos (compatible pero no_elegible):")
    for r in m["false_positives"] or []:
        print(f"   FP {r['call_id']} x {r['client_id']} [{r['reason']}] {r['notes']}")
    if not m["false_positives"]:
        print("   (ninguno)")
    print("\nPor convocatoria / by call:  n  FP  missed  precision")
    for k, g in m["by_call"].items():
        print(f"   {k:8} {g['n']:3} {g['false_positives']:3} {g['missed']:4}   {_pct(g['precision_compatible'])}")
    print("Por motivo / by reason:      n  FP  missed")
    for k, g in m["by_reason"].items():
        print(f"   {k:28} {g['n']:3} {g['false_positives']:3} {g['missed']:4}")
    for n in notes:
        print(f"NOTE: {n}")
    print(f"\nGate: {gate.explanation}")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--golden", default=str(dataset.EVAL_DIR / "golden_set.jsonl"))
    ap.add_argument("--clients", default=str(dataset.EVAL_DIR / "clients.json"))
    ap.add_argument("--calls-dir", default=str(dataset.CALLS_DIR))
    ap.add_argument("--today", default=EVAL_TODAY.isoformat(), help="pinned evaluation date (YYYY-MM-DD)")
    ap.add_argument("--verify", action="store_true", help="run matching.aid_verifier on compatible pairs")
    ap.add_argument("--fake-llm", action="store_true", help="offline verifier stub (always 'confirma')")
    ap.add_argument("--gate", action="store_true", help="exit 1 if the ship gate fails")
    ap.add_argument("--min-precision", type=float, default=0.90)
    ap.add_argument("--min-n", type=int, default=20)
    ap.add_argument("--out", default=str(dataset.EVAL_DIR / "last_run.json"))
    args = ap.parse_args(argv)

    today = date.fromisoformat(args.today)
    labels, predictions, metrics, notes = run(
        args.golden, args.clients, args.calls_dir, today, verify=args.verify, fake_llm=args.fake_llm
    )
    gate = ship_gate(metrics, min_precision=args.min_precision, min_n=args.min_n)
    print_report(metrics, gate, notes)

    Path(args.out).write_text(json.dumps({
        "today": today.isoformat(), "notes": notes, "metrics": metrics, "gate": gate.to_dict(),
        "predictions": [
            {"call_id": k[0], "client_id": k[1], "tier": p.tier, "verdict": p.verdict, "effective_tier": effective_tier(p)}
            for k, p in sorted(predictions.items())
        ],
    }, ensure_ascii=False, indent=2, default=str) + "\n", encoding="utf-8")
    return 1 if (args.gate and not gate.passed) else 0


if __name__ == "__main__":
    raise SystemExit(main())
