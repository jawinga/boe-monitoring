"""Precision-first metrics for the ayudas finder.

Inputs
- predictions: {(call_id, client_id): Prediction | dict | str}. A str is a tier.
  A pair absent from predictions is treated as 'descartada' (the filter never
  surfaced it) and counted as "not predicted" for coverage.
- labels: rows from golden_set.jsonl (label in elegible | no_elegible | incierto).

Semantics
- effective tier: the verifier may only DOWNGRADE (compatible -> por_verificar on
  'duda', -> descartada on 'rechaza'); it never upgrades.
- precision(compatible) = elegible / (elegible + no_elegible) among labelled
  compatible pairs. 'incierto' labels are excluded from precision (reported).
- recall_surfaced = share of 'elegible' pairs in compatible + por_verificar.
- leak (missed opportunities) = 'elegible' pairs predicted descartada, reported
  separately from false positives.
"""

import math
from collections import defaultdict
from dataclasses import dataclass, field

TIERS = ("compatible", "por_verificar", "descartada")


@dataclass
class Prediction:
    tier: str
    verdict: str | None = None  # 'confirma' | 'duda' | 'rechaza' | None


def _coerce(pred) -> Prediction:
    if isinstance(pred, Prediction):
        return pred
    if isinstance(pred, str):
        return Prediction(pred)
    return Prediction(pred["tier"], pred.get("verdict") or pred.get("verifier_verdict"))


def effective_tier(pred) -> str:
    p = _coerce(pred)
    if p.tier not in TIERS:
        raise ValueError(f"unknown tier {p.tier!r}")
    if p.verdict == "rechaza" and p.tier != "descartada":
        return "descartada"
    if p.verdict == "duda" and p.tier == "compatible":
        return "por_verificar"
    return p.tier


def wilson_interval(successes: int, n: int, z: float = 1.96) -> tuple[float, float] | None:
    if n == 0:
        return None
    p = successes / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return max(0.0, centre - half), min(1.0, centre + half)


def _ratio(num: int, den: int) -> float | None:
    return num / den if den else None


def _group_table(rows: list[dict], key: str) -> dict[str, dict]:
    groups: dict[str, dict] = defaultdict(lambda: {
        "n": 0, "compatible_tp": 0, "false_positives": 0, "missed": 0, "errors": 0,
    })
    for r in rows:
        g = groups[r[key] or "(sin motivo)"]
        g["n"] += 1
        if r["tier"] == "compatible" and r["label"] == "elegible":
            g["compatible_tp"] += 1
        if r["tier"] == "compatible" and r["label"] == "no_elegible":
            g["false_positives"] += 1
        if r["tier"] == "descartada" and r["label"] == "elegible":
            g["missed"] += 1
    for g in groups.values():
        g["errors"] = g["false_positives"] + g["missed"]
        g["precision_compatible"] = _ratio(g["compatible_tp"], g["compatible_tp"] + g["false_positives"])
    return dict(sorted(groups.items()))


def compute_metrics(predictions: dict, labels: list[dict]) -> dict:
    rows: list[dict] = []
    for lab in labels:
        pair = (str(lab["call_id"]), str(lab["client_id"]))
        predicted = pair in predictions
        tier = effective_tier(predictions[pair]) if predicted else "descartada"
        rows.append({
            "call_id": pair[0], "client_id": pair[1], "label": lab["label"],
            "reason": lab.get("reason", ""), "tier": tier, "predicted": predicted,
            "notes": lab.get("notes", ""),
        })

    n_total = len(rows)
    incierto = [r for r in rows if r["label"] == "incierto"]
    decided = [r for r in rows if r["label"] != "incierto"]
    eligible = [r for r in decided if r["label"] == "elegible"]
    negatives = [r for r in decided if r["label"] == "no_elegible"]

    comp = [r for r in decided if r["tier"] == "compatible"]
    tp = sum(1 for r in comp if r["label"] == "elegible")
    fp_rows = [r for r in comp if r["label"] == "no_elegible"]
    fp = len(fp_rows)
    precision = _ratio(tp, tp + fp)
    ci = wilson_interval(tp, tp + fp)

    surfaced_elig = sum(1 for r in eligible if r["tier"] in ("compatible", "por_verificar"))
    missed_rows = [r for r in eligible if r["tier"] == "descartada"]
    neg_rejected = sum(1 for r in negatives if r["tier"] == "descartada")

    pv = [r for r in rows if r["tier"] == "por_verificar"]
    pv_breakdown = {lab: sum(1 for r in pv if r["label"] == lab) for lab in ("elegible", "no_elegible", "incierto")}

    tier_by_label = {
        lab: {t: sum(1 for r in rows if r["label"] == lab and r["tier"] == t) for t in TIERS}
        for lab in ("elegible", "no_elegible", "incierto")
    }

    def slim(r):
        return {k: r[k] for k in ("call_id", "client_id", "label", "reason", "tier", "notes")}

    return {
        "n_labelled": n_total,
        "n_incierto": len(incierto),
        "n_decided": len(decided),
        "n_eligible": len(eligible),
        "n_not_eligible": len(negatives),
        "compatible": {
            "n_labelled": len(comp), "true_positive": tp, "false_positive": fp,
            "incierto": sum(1 for r in rows if r["tier"] == "compatible" and r["label"] == "incierto"),
        },
        "precision_compatible": precision,
        "precision_ci95": list(ci) if ci else None,
        "recall_compatible": _ratio(tp, len(eligible)),
        "recall_surfaced": _ratio(surfaced_elig, len(eligible)),
        "false_positives": [slim(r) for r in fp_rows],
        "por_verificar": {"n": len(pv), "by_label": pv_breakdown},
        "missed_opportunities": [slim(r) for r in missed_rows],
        "leak_rate": _ratio(len(missed_rows), len(eligible)),
        "negatives_rejected_rate": _ratio(neg_rejected, len(negatives)),
        "coverage": _ratio(sum(1 for r in rows if r["predicted"]), n_total),
        "surfaced_rate": _ratio(sum(1 for r in rows if r["tier"] != "descartada"), n_total),
        "tier_by_label": tier_by_label,
        "incierto_pairs": [slim(r) for r in incierto],
        "by_call": _group_table(rows, "call_id"),
        "by_reason": _group_table(rows, "reason"),
    }


@dataclass
class GateResult:
    passed: bool
    explanation: str
    reasons: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {"passed": self.passed, "explanation": self.explanation, "reasons": self.reasons}


def ship_gate(metrics: dict, min_precision: float = 0.90, min_n: int = 20) -> GateResult:
    """Pass only if precision('compatible') >= min_precision on at least min_n
    labelled compatible pairs (eligible + no_elegible; incierto excluded)."""
    comp = metrics["compatible"]
    n = comp["true_positive"] + comp["false_positive"]
    precision = metrics["precision_compatible"]
    ci = metrics.get("precision_ci95")
    ci_txt = f" (IC95% {ci[0]:.2f}-{ci[1]:.2f})" if ci else ""
    if n < min_n or precision is None:
        msg = (f"FAIL: solo {n} pares 'compatible' etiquetados (minimo {min_n}); muestra insuficiente "
               f"para decidir / too few samples to be meaningful.")
        return GateResult(False, msg, ["muestra_insuficiente"])
    if precision < min_precision:
        msg = (f"FAIL: precision {precision:.1%}{ci_txt} < {min_precision:.0%} con n={n}; "
               f"{comp['false_positive']} falsos positivos.")
        return GateResult(False, msg, ["precision_baja"])
    return GateResult(True, f"PASS: precision {precision:.1%}{ci_txt} >= {min_precision:.0%} con n={n}.", [])
