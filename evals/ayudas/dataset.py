"""Loaders and validators for the ayudas golden set (pure stdlib + project models)."""

import json
import re
import unicodedata
import uuid
from pathlib import Path

EVAL_DIR = Path(__file__).resolve().parent
CALLS_DIR = EVAL_DIR / "calls"
LABELS = ("elegible", "no_elegible", "incierto")
GESTORIA_ID = uuid.uuid5(uuid.NAMESPACE_URL, "boe-monitoring/evals/ayudas/gestoria")


def client_uuid(client_id: str) -> uuid.UUID:
    """Stable UUID for a golden-set client id (so predictions map back to labels)."""
    return uuid.uuid5(uuid.NAMESPACE_URL, f"boe-monitoring/evals/ayudas/client/{client_id}")


def read_golden(path: Path | str) -> list[dict]:
    """Read and validate golden_set.jsonl. Blank lines and lines starting with '#' are skipped."""
    rows: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for n, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"{path}:{n}: invalid JSON ({exc})") from exc
        for key in ("call_id", "client_id", "label"):
            if not row.get(key):
                raise ValueError(f"{path}:{n}: missing '{key}'")
        if row["label"] not in LABELS:
            raise ValueError(f"{path}:{n}: label must be one of {LABELS}, got {row['label']!r}")
        pair = (str(row["call_id"]), str(row["client_id"]))
        if pair in seen:
            raise ValueError(f"{path}:{n}: duplicate pair {pair}")
        seen.add(pair)
        row["call_id"], row["client_id"] = pair
        row.setdefault("reason", "")
        row.setdefault("labelled_by", "")
        row.setdefault("notes", "")
        rows.append(row)
    return rows


def read_clients_raw(path: Path | str) -> list[dict]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def build_clients(raw_clients: list[dict]):
    """Return {client_id: db.models.Client}."""
    from db.models import Client

    out = {}
    for raw in raw_clients:
        data = {k: v for k, v in raw.items() if not k.startswith("_") and k != "id"}
        out[raw["id"]] = Client(id=client_uuid(raw["id"]), gestoria_id=GESTORIA_ID, **data)
    return out


def load_call(call_id: str, calls_dir: Path | str = CALLS_DIR):
    """Return (Convocatoria, source_text, CallRequirements | None)."""
    from ingestion.bdns_client import parse_convocatoria
    from matching.models import CallRequirements

    calls_dir = Path(calls_dir)
    raw = json.loads((calls_dir / f"{call_id}.json").read_text(encoding="utf-8"))
    conv = parse_convocatoria(raw)
    txt = calls_dir / f"{call_id}.txt"
    text = txt.read_text(encoding="utf-8") if txt.exists() else ""
    req_path = calls_dir / f"{call_id}.requirements.json"
    reqs = None
    if req_path.exists():
        reqs = CallRequirements.model_validate_json(req_path.read_text(encoding="utf-8"))
    return conv, text, reqs


def _fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text).strip().lower()


def quote_in_text(quote: str, text: str) -> bool:
    """Whitespace/accent-insensitive verbatim check (same idea as the contract)."""
    return _fold(quote) in _fold(text)


def unverifiable_quotes(reqs, text: str) -> list[str]:
    quotes = [r.quote for r in reqs.requirements] + list(reqs.exclusions)
    for q in (reqs.max_per_beneficiary_quote, reqs.intensity_quote):
        if q:
            quotes.append(q)
    return [q for q in quotes if not quote_in_text(q, text)]
