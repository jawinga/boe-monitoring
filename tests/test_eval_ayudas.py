"""Tests for the ayudas eval harness: metrics (hand-computed) and seed-set integrity."""

import json

import pytest

from evals.ayudas import dataset
from evals.ayudas.metrics import Prediction, compute_metrics, effective_tier, ship_gate


def L(call, client, label, reason=""):
    return {"call_id": call, "client_id": client, "label": label, "reason": reason}


# ---- metrics -----------------------------------------------------------

def test_precision_recall_and_error_tables():
    labels = [
        L("a", "1", "elegible", "ok"), L("a", "2", "elegible", "ok"), L("a", "3", "no_elegible", "sector"),
        L("b", "1", "no_elegible", "deudas"), L("b", "2", "elegible", "ok"), L("b", "3", "incierto", "datos"),
        L("b", "4", "no_elegible", "sector"),
    ]
    preds = {
        ("a", "1"): "compatible", ("a", "2"): "compatible", ("a", "3"): "compatible",   # TP TP FP
        ("b", "1"): "compatible",                                                       # FP
        ("b", "2"): "por_verificar", ("b", "3"): "por_verificar",
        # ("b","4") absent -> descartada
    }
    m = compute_metrics(preds, labels)
    assert m["compatible"]["true_positive"] == 2 and m["compatible"]["false_positive"] == 2
    assert m["precision_compatible"] == 0.5
    assert m["recall_compatible"] == pytest.approx(2 / 3)
    assert m["recall_surfaced"] == 1.0
    assert m["por_verificar"]["by_label"] == {"elegible": 1, "no_elegible": 0, "incierto": 1}
    assert m["n_incierto"] == 1 and m["n_decided"] == 6
    assert m["leak_rate"] == 0.0 and m["missed_opportunities"] == []
    assert m["negatives_rejected_rate"] == pytest.approx(1 / 3)  # only b4 of {a3,b1,b4}
    assert m["coverage"] == pytest.approx(6 / 7)
    assert {(r["call_id"], r["client_id"]) for r in m["false_positives"]} == {("a", "3"), ("b", "1")}
    assert m["by_call"]["a"]["false_positives"] == 1 and m["by_call"]["a"]["precision_compatible"] == pytest.approx(2 / 3)
    assert m["by_reason"]["sector"]["false_positives"] == 1
    assert m["by_reason"]["deudas"]["false_positives"] == 1


def test_missed_opportunities_reported_separately():
    labels = [L("a", "1", "elegible"), L("a", "2", "elegible"), L("a", "3", "no_elegible")]
    preds = {("a", "1"): "compatible", ("a", "2"): "descartada", ("a", "3"): "descartada"}
    m = compute_metrics(preds, labels)
    assert m["precision_compatible"] == 1.0
    assert m["leak_rate"] == 0.5
    assert [(r["call_id"], r["client_id"]) for r in m["missed_opportunities"]] == [("a", "2")]
    assert m["false_positives"] == []
    assert m["by_call"]["a"]["missed"] == 1 and m["by_call"]["a"]["false_positives"] == 0


def test_zero_division_is_none_not_error():
    m = compute_metrics({}, [])
    assert m["precision_compatible"] is None and m["recall_surfaced"] is None
    assert m["leak_rate"] is None and m["coverage"] is None
    only_inc = compute_metrics({("a", "1"): "compatible"}, [L("a", "1", "incierto")])
    assert only_inc["precision_compatible"] is None
    assert only_inc["compatible"]["incierto"] == 1 and only_inc["compatible"]["true_positive"] == 0
    assert only_inc["incierto_pairs"][0]["client_id"] == "1"


def test_verifier_can_only_downgrade():
    assert effective_tier(Prediction("compatible", "confirma")) == "compatible"
    assert effective_tier(Prediction("compatible", "duda")) == "por_verificar"
    assert effective_tier(Prediction("compatible", "rechaza")) == "descartada"
    assert effective_tier(Prediction("por_verificar", "confirma")) == "por_verificar"
    assert effective_tier(Prediction("por_verificar", "duda")) == "por_verificar"
    assert effective_tier(Prediction("descartada", "confirma")) == "descartada"
    assert effective_tier({"tier": "compatible", "verdict": "rechaza"}) == "descartada"
    with pytest.raises(ValueError):
        effective_tier("bogus")
    labels = [L("a", "1", "no_elegible"), L("a", "2", "elegible")]
    preds = {("a", "1"): Prediction("compatible", "rechaza"), ("a", "2"): Prediction("compatible", "duda")}
    m = compute_metrics(preds, labels)
    assert m["false_positives"] == [] and m["precision_compatible"] is None
    assert m["por_verificar"]["by_label"]["elegible"] == 1


def _m(tp, fp):
    labels = [L("a", f"t{i}", "elegible") for i in range(tp)] + [L("a", f"f{i}", "no_elegible") for i in range(fp)]
    return compute_metrics({(r["call_id"], r["client_id"]): "compatible" for r in labels}, labels)


def test_ship_gate():
    tiny = ship_gate(_m(5, 0), min_precision=0.9, min_n=20)
    assert not tiny.passed and "muestra_insuficiente" in tiny.reasons  # 100% on 5 samples is not evidence
    assert not ship_gate(compute_metrics({}, []), min_n=1).passed       # no compatible at all
    low = ship_gate(_m(18, 4), min_n=20)                                # 81.8%
    assert not low.passed and low.reasons == ["precision_baja"]
    ok = ship_gate(_m(27, 3), min_n=20)                                 # exactly 90%
    assert ok.passed and "PASS" in ok.explanation
    assert not ship_gate(_m(27, 3), min_precision=0.95, min_n=20).passed


# ---- seed set ----------------------------------------------------------

def test_seed_set_is_consistent():
    labels = dataset.read_golden(dataset.EVAL_DIR / "golden_set.jsonl")
    raw_clients = dataset.read_clients_raw(dataset.EVAL_DIR / "clients.json")
    clients = dataset.build_clients(raw_clients)
    assert len(labels) >= 50 and len(clients) >= 10
    assert {r["label"] for r in labels} == {"elegible", "no_elegible", "incierto"}
    for row in labels:
        assert row["client_id"] in clients, row
        conv, text, _ = dataset.load_call(row["call_id"])
        assert conv.codigo_bdns == row["call_id"] and text.strip()
        assert row["reason"] and row["labelled_by"].startswith("SEED-SYNTHETIC")


def test_requirements_quotes_are_verbatim():
    files = sorted(dataset.CALLS_DIR.glob("*.requirements.json"))
    assert files
    for f in files:
        call_id = f.name.split(".")[0]
        _, text, reqs = dataset.load_call(call_id)
        assert reqs is not None and reqs.codigo_bdns == call_id
        assert dataset.unverifiable_quotes(reqs, text) == [], f.name


def test_read_golden_rejects_bad_rows(tmp_path):
    p = tmp_path / "g.jsonl"
    p.write_text(json.dumps(L("a", "1", "quizas")) + "\n")
    with pytest.raises(ValueError):
        dataset.read_golden(p)
    p.write_text(json.dumps(L("a", "1", "elegible")) + "\n" + json.dumps(L("a", "1", "incierto")) + "\n")
    with pytest.raises(ValueError, match="duplicate"):
        dataset.read_golden(p)


def test_eval_script_runs_offline():
    import importlib.util
    spec = importlib.util.spec_from_file_location("eval_ayudas", dataset.EVAL_DIR.parents[1] / "scripts" / "eval_ayudas.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    labels, preds, m, _ = mod.run(
        dataset.EVAL_DIR / "golden_set.jsonl", dataset.EVAL_DIR / "clients.json", dataset.CALLS_DIR, mod.EVAL_TODAY
    )
    assert m["n_labelled"] == len(labels) and m["coverage"] == 1.0
