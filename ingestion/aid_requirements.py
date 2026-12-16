"""LLM extraction of the REAL eligibility requirements of a subvención call.

    python -m ingestion.aid_requirements --codigo 941239 [--dry-run]
    python -m ingestion.aid_requirements --all-missing [--limit 50] [--dry-run]

The LLM only *reads* the call text. Everything it returns is distrusted:

1. every requirement carries a verbatim quote; code checks the quote occurs in
   the text actually sent (whitespace / accent / case / hyphenation tolerant);
2. every number (thresholds, max per beneficiary, intensity) must appear in its
   own quote;
3. two differently-ordered prompt variants are run and only what both agree on
   survives (``consensus=True``);
4. truncated / empty / "texto parcial" sources give ``complete=False`` so the
   matcher treats every check as unknown;
5. any LLM failure yields an empty ``CallRequirements(complete=False)`` and is
   logged, never raised into the pipeline.

See docs/ayudas-contract.md.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import structlog
from pydantic import BaseModel, Field, ValidationError

from ingestion.models import Convocatoria
from lib.text import truncate_head_tail
from matching.models import CallRequirements, ExtractedRequirement

logger = structlog.get_logger(__name__)

_PROMPTS_DIR = Path(__file__).resolve().parent.parent / "prompts"
_PROMPT_PATH = _PROMPTS_DIR / "aid_requirements.txt"
_SKILLS_DIR = _PROMPTS_DIR / "aid_requirements_skills"
_EXAMPLES_FILE = "examples.txt"

DEFAULT_MAX_CHARS = 30_000
MAX_TOKENS = 3000
MIN_QUOTE_CHARS = 8
MAX_QUOTE_CHARS = 600

LLMCallable = Callable[[str, str, int, "type[BaseModel] | None"], tuple[dict, dict]]

# kind -> clients.metadata / clients column the requirement needs (contract).
_CLIENT_FIELD_BY_KIND: dict[str, str | None] = {
    "facturacion": "facturacion_anual",
    "antiguedad": "fecha_constitucion",
    "tamano": "tamano_pyme",
    "de_minimis": "de_minimis_usado_eur",
    "deudas_aeat_ss": "al_corriente_aeat_ss",
    "inversion_minima": None,
    "proyecto_financiable": None,
}
_KNOWN_CLIENT_FIELDS = {
    "facturacion_anual", "fecha_constitucion", "tamano_pyme", "de_minimis_usado_eur",
    "al_corriente_aeat_ss", "num_employees", "cnae_codes", "entity_type", "tax_regime",
}


# Legal regime of the aid. The crisis test, sector exclusions and de minimis ceilings depend on it.
LEGAL_BASES = {
    "rgec", "minimis_general", "minimis_agricola", "minimis_pesca", "minimis_sieg",
    "arbe", "ayuda_nacional", "desconocido",
}


# ── LLM output schema ───────────────────────────────────────────

class _LLMOutput(BaseModel):
    """Top-level shape asked of the LLM. Items are validated one by one in code
    so that a single malformed requirement does not discard the others."""

    requirements: list[dict[str, object]] = Field(default_factory=list)
    max_per_beneficiary_eur: float | None = None
    max_per_beneficiary_quote: str | None = None
    intensity_pct: float | None = None
    intensity_quote: str | None = None
    exclusions: list[str] = Field(default_factory=list)
    legal_basis: str | None = None
    legal_basis_quote: str | None = None
    text_is_partial: bool = False


# ── Text normalisation and quote verification ──────────────────

_QUOTES = str.maketrans({
    "«": '"', "»": '"', "“": '"', "”": '"', "„": '"', "‘": "'", "’": "'", "`": "'",
    "–": "-", "—": "-", "−": "-", "‐": "-", "‑": "-",
})
_ZERO_WIDTH = dict.fromkeys(map(ord, "­\u200b‌‍⁠﻿"), None)
_ELLIPSIS_RE = re.compile(r"\.\.\.|…|\[\s*\.\.\.\s*\]|\[\s*…\s*\]")


def normalize_text(text: str) -> str:
    """Fold case, accents, quote/dash styles, line-break hyphenation and whitespace."""
    text = unicodedata.normalize("NFKD", text).translate(_ZERO_WIDTH).translate(_QUOTES)
    text = "".join(c for c in text if not unicodedata.combining(c)).lower()
    text = re.sub(r"(?<=\w)-[ \t]*\r?\n[ \t]*(?=\w)", "", text)  # "defini-\nción" -> "definicion"
    return re.sub(r"\s+", " ", text).strip()


def _compact(norm: str) -> str:
    return re.sub(r"[^a-z0-9]", "", norm)


_BUDGET_WORDS = ("credito", "presupuesto total", "dotacion", "por proyecto", "por solicitud", "por actuacion")


def _is_budget_or_project_cap(quote: str) -> bool:
    """A quote that really exists and contains the number can still describe the call's total
    budget or a per-project cap. Reject it unless it explicitly says 'por beneficiario'/'por entidad'."""
    q = normalize_text(quote)
    if "por beneficiario" in q or "por entidad" in q or "por empresa" in q or "por solicitante" in q:
        return False
    return any(w in q for w in _BUDGET_WORDS)


def is_percentage_cap(quote: str | None) -> bool:
    """True when a 'cap' quote is a percentage of eligible costs (intensity), not an amount in euros.
    Such a quote must never be rendered as an amount per beneficiary."""
    if not quote:
        return False
    q = normalize_text(quote)
    has_pct = "%" in quote or "por ciento" in q or "porcentaje" in q
    has_eur = "€" in quote or "euro" in q or "eur " in q + " "
    return has_pct and not has_eur


def verify_quote(quote: str | None, source_text: str, min_chars: int = MIN_QUOTE_CHARS) -> bool:
    """True iff `quote` occurs verbatim (modulo whitespace, accents, case,
    quote/dash style and line-break hyphenation) in `source_text`.

    Quotes with ellipses, or shorter than `min_chars` once normalised, are
    rejected: a short quote proves nothing.
    """
    if not quote or not source_text:
        return False
    if _ELLIPSIS_RE.search(quote):
        return False
    q = normalize_text(quote)
    if len(q) < min_chars or len(quote) > MAX_QUOTE_CHARS:
        return False
    src = normalize_text(source_text)
    if q in src:
        return True
    # Punctuation/spacing-insensitive fallback ("n.º 651" vs "n.o651", "50 000" vs "50.000").
    cq = _compact(q)
    return len(cq) >= min_chars and cq in _compact(src)


# ── Numbers in quotes ───────────────────────────────────────────

_WORD_NUMBERS = {
    "un": 1, "uno": 1, "una": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5, "seis": 6,
    "siete": 7, "ocho": 8, "nueve": 9, "diez": 10, "once": 11, "doce": 12, "trece": 13,
    "catorce": 14, "quince": 15, "dieciseis": 16, "diecisiete": 17, "dieciocho": 18,
    "diecinueve": 19, "veinte": 20, "treinta": 30, "cuarenta": 40, "cincuenta": 50,
    "sesenta": 60, "setenta": 70, "ochenta": 80, "noventa": 90, "cien": 100, "ciento": 100,
}
_NUM_RE = re.compile(r"\d{1,3}(?:[.  ]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?")
_MULT_RE = re.compile(r"\s*(millones|millon|mill\b|m€|meur\b|mil\b)")
_WORD_NUM_RE = re.compile(
    r"\b(" + "|".join(sorted(_WORD_NUMBERS, key=len, reverse=True)) + r")\b(?:\s+(millones|millon|mil)\b)?"
)


def _parse_number(token: str) -> float | None:
    token = token.replace(" ", " ")
    if " " in token:
        token = token.replace(" ", "")
    try:
        if "," in token:
            return float(token.replace(".", "").replace(",", "."))
        if "." in token:
            if re.fullmatch(r"\d{1,3}(\.\d{3})+", token):
                return float(token.replace(".", ""))
            return float(token)
        return float(token)
    except ValueError:
        return None


def _multiplier(word: str) -> float:
    return 1_000.0 if word == "mil" else 1_000_000.0


def numbers_in_text(text: str) -> set[float]:
    """Every numeric value a quote can be read as ('1.500.000', '50 000',
    '1,5 millones', '50 mil euros', 'dos años', '40 %'), including both the raw
    number and its multiplied value when followed by mil/millones."""
    norm = normalize_text(text)
    out: set[float] = set()
    for m in _NUM_RE.finditer(norm):
        value = _parse_number(m.group(0))
        if value is None:
            continue
        out.add(value)
        mult = _MULT_RE.match(norm, m.end())
        if mult:
            out.add(value * _multiplier(mult.group(1)))
    for m in _WORD_NUM_RE.finditer(norm):
        base = float(_WORD_NUMBERS[m.group(1)])
        out.add(base)
        if m.group(2):
            out.add(base * _multiplier(m.group(2)))
    return out


def value_in_quote(value: float, quote: str | None) -> bool:
    if quote is None:
        return False
    return any(math.isclose(value, n, rel_tol=1e-9, abs_tol=0.005) for n in numbers_in_text(quote))


# ── Prompt assembly ─────────────────────────────────────────────

@lru_cache(maxsize=1)
def _load_parts() -> tuple[str, tuple[str, ...], tuple[str, ...]]:
    template = _PROMPT_PATH.read_text(encoding="utf-8").strip()
    skills = tuple(
        p.read_text(encoding="utf-8").strip()
        for p in sorted(_SKILLS_DIR.glob("*.txt"))
        if p.name != _EXAMPLES_FILE
    )
    raw_examples = (_SKILLS_DIR / _EXAMPLES_FILE).read_text(encoding="utf-8").strip()
    examples = tuple(
        b.strip() for b in re.split(r"\n(?=EJEMPLO \d)", raw_examples) if b.strip()
    )
    return template, skills, examples


def build_system_prompt(variant: str = "A") -> str:
    """Compose the system prompt. Variant 'B' reverses the order of the skills
    and the few-shot examples (used for the self-consistency run)."""
    template, skills, examples = _load_parts()
    if variant == "B":
        skills, examples = tuple(reversed(skills)), tuple(reversed(examples))
    return (
        template.replace("{{SKILLS}}", "\n\n".join(skills))
        .replace("{{EXAMPLES}}", "\n\n".join(examples))
    )


def _bdns_context(conv: Convocatoria) -> str:
    lines = [f"Título: {conv.titulo}"]
    if conv.tipos_beneficiarios:
        lines.append("Tipos de beneficiario (BDNS): " + "; ".join(conv.tipos_beneficiarios))
    if conv.descripcion_finalidad:
        lines.append(f"Finalidad (BDNS): {conv.descripcion_finalidad}")
    if conv.regiones:
        lines.append("Regiones (BDNS): " + "; ".join(conv.regiones))
    return "\n".join(lines)


def build_user_message(conv: Convocatoria, text_for_llm: str, variant: str = "A") -> str:
    ctx = f"<datos_bdns>\n{_bdns_context(conv)}\n</datos_bdns>"
    body = f"<texto_convocatoria>\n{text_for_llm}\n</texto_convocatoria>"
    if variant == "B":
        return (
            f"{body}\n\n{ctx}\n\nRecorre las familias de requisitos de la última a la primera "
            "y devuelve el JSON del esquema. Recuerda: citas literales, nada inferido."
        )
    return (
        f"{ctx}\n\n{body}\n\nDevuelve el JSON del esquema. "
        "Recuerda: citas literales, nada inferido."
    )


# ── Default LLM ─────────────────────────────────────────────────

def default_llm(
    system: str, user: str, max_tokens: int, schema: type[BaseModel] | None
) -> tuple[dict, dict]:
    from lib.claude_client import call_claude_json  # lazy: keeps imports light for tests

    return call_claude_json(system, user, max_tokens=max_tokens, schema=schema)


# ── Parsing and verification of one LLM run ────────────────────

@dataclass
class _Run:
    requirements: list[ExtractedRequirement] = field(default_factory=list)
    max_eur: float | None = None
    max_quote: str | None = None
    pct: float | None = None
    pct_quote: str | None = None
    exclusions: list[str] = field(default_factory=list)
    legal_basis: str | None = None
    legal_basis_quote: str | None = None
    partial: bool = False
    model: str | None = None
    drops: dict[str, int] = field(default_factory=dict)

    def drop(self, reason: str, n: int = 1) -> None:
        self.drops[reason] = self.drops.get(reason, 0) + n


def _clean_key(key: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", normalize_text(key)).strip("_")


def _verify_requirement(req: ExtractedRequirement, source: str) -> str | None:
    """Reason to drop, or None if the requirement is trustworthy."""
    if not verify_quote(req.quote, source):
        return "quote_not_in_source"
    for value in (req.min_value, req.max_value):
        if value is not None and not value_in_quote(value, req.quote):
            return "number_not_in_quote"
    return None


def _check_run(raw: dict, source: str, model: str | None) -> _Run:
    out = _LLMOutput.model_validate(raw)
    run = _Run(partial=out.text_is_partial, model=model)

    seen: set[str] = set()
    for item in out.requirements:
        try:
            req = ExtractedRequirement.model_validate(item)
        except ValidationError:
            run.drop("invalid_item")
            continue
        req.key = _clean_key(req.key) or req.kind
        req.quote = req.quote.strip()
        if req.kind in _CLIENT_FIELD_BY_KIND:
            req.needs_client_field = _CLIENT_FIELD_BY_KIND[req.kind]
        elif req.needs_client_field not in _KNOWN_CLIENT_FIELDS:
            req.needs_client_field = None
        reason = _verify_requirement(req, source)
        if reason is None and req.key in seen:
            reason = "duplicate_key"
        if reason:
            run.drop(reason)
            continue
        seen.add(req.key)
        run.requirements.append(req)

    # max per beneficiary: quote must verify AND contain the number.
    if out.max_per_beneficiary_eur is not None or out.max_per_beneficiary_quote:
        v, q = out.max_per_beneficiary_eur, out.max_per_beneficiary_quote
        if (
            v is not None and v > 0 and verify_quote(q, source) and value_in_quote(v, q)
            and not _is_budget_or_project_cap(q)  # type: ignore[arg-type]
            and not is_percentage_cap(q)
        ):
            run.max_eur, run.max_quote = v, q.strip()  # type: ignore[union-attr]
        else:
            run.drop("max_per_beneficiary")
    if out.intensity_pct is not None or out.intensity_quote:
        v, q = out.intensity_pct, out.intensity_quote
        if v is not None and 0 < v <= 100 and verify_quote(q, source) and value_in_quote(v, q):
            run.pct, run.pct_quote = v, q.strip()  # type: ignore[union-attr]
        else:
            run.drop("intensity")
    if out.legal_basis or out.legal_basis_quote:
        basis = normalize_text(out.legal_basis or "").replace(" ", "_")
        if basis in LEGAL_BASES and basis != "desconocido" and verify_quote(out.legal_basis_quote, source):
            run.legal_basis, run.legal_basis_quote = basis, out.legal_basis_quote.strip()  # type: ignore[union-attr]
        else:
            run.drop("legal_basis")
    for quote in out.exclusions:
        if verify_quote(quote, source):
            run.exclusions.append(quote.strip())
        else:
            run.drop("exclusion_quote_not_in_source")
    return run


# ── Self-consistency ────────────────────────────────────────────

def quotes_overlap(a: str, b: str, threshold: float = 0.6) -> bool:
    """Same passage: one contains the other, or the word sets overlap strongly
    (Jaccard >= threshold, or >= threshold of the shorter one with >= 4 shared words)."""
    na, nb = normalize_text(a), normalize_text(b)
    if not na or not nb:
        return False
    if na in nb or nb in na:
        return True
    ta, tb = set(re.findall(r"\w+", na)), set(re.findall(r"\w+", nb))
    if not ta or not tb:
        return False
    shared = len(ta & tb)
    return shared / len(ta | tb) >= threshold or (
        shared >= 4 and shared / min(len(ta), len(tb)) >= threshold
    )


def _same_value(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return a is b
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=0.005)


def _agree(a: ExtractedRequirement, b: ExtractedRequirement) -> bool:
    return (a.key == b.key or a.kind == b.kind) and quotes_overlap(a.quote, b.quote)


def merge_consensus(a: _Run, b: _Run) -> _Run:
    """Keep only what both runs agree on (run A's wording is kept)."""
    out = _Run(partial=a.partial or b.partial, model=a.model, drops=dict(a.drops))
    for k, n in b.drops.items():
        out.drops[k] = out.drops.get(k, 0) + n

    for req in a.requirements:
        match = next((r for r in b.requirements if _agree(req, r)), None)
        if match is None:
            out.drop("consensus_missing")
        elif not (_same_value(req.min_value, match.min_value)
                  and _same_value(req.max_value, match.max_value)):
            out.drop("consensus_value_disagreement")
        else:
            out.requirements.append(req)
    out.drop("consensus_missing", sum(
        1 for r in b.requirements if not any(_agree(x, r) for x in a.requirements)
    ))

    if a.max_eur is not None and b.max_eur is not None and _same_value(a.max_eur, b.max_eur):
        out.max_eur, out.max_quote = a.max_eur, a.max_quote
    elif a.max_eur is not None or b.max_eur is not None:
        out.drop("consensus_max_per_beneficiary")
    if a.pct is not None and b.pct is not None and _same_value(a.pct, b.pct):
        out.pct, out.pct_quote = a.pct, a.pct_quote
    elif a.pct is not None or b.pct is not None:
        out.drop("consensus_intensity")
    if a.legal_basis and a.legal_basis == b.legal_basis:
        out.legal_basis, out.legal_basis_quote = a.legal_basis, a.legal_basis_quote
    elif a.legal_basis or b.legal_basis:
        out.drop("consensus_legal_basis")
    for ex in a.exclusions:
        if any(quotes_overlap(ex, other) for other in b.exclusions):
            out.exclusions.append(ex)
        else:
            out.drop("consensus_exclusion")
    return out


# ── Public API ──────────────────────────────────────────────────

def hash_source(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def is_cache_hit(existing: CallRequirements | None, source_text: str) -> bool:
    """True when `existing` was extracted from exactly this text."""
    return (
        existing is not None
        and existing.source_hash is not None
        and existing.source_hash == hash_source(source_text or "")
    )


def _failure(conv: Convocatoria, reason: str, error: str = "") -> CallRequirements:
    logger.error("aid_requirements_failed", codigo=conv.codigo_bdns, reason=reason, error=error)
    return CallRequirements(codigo_bdns=conv.codigo_bdns, complete=False)


def extract_requirements(
    conv: Convocatoria,
    source_text: str,
    llm: LLMCallable | None = None,
    *,
    consensus: bool = True,
    max_chars: int = DEFAULT_MAX_CHARS,
) -> CallRequirements:
    """Extract quote-verified requirements. Never raises on LLM problems."""
    text = source_text or ""
    source_hash = hash_source(text)
    if not text.strip():
        logger.warning("aid_requirements_empty_source", codigo=conv.codigo_bdns)
        return CallRequirements(codigo_bdns=conv.codigo_bdns, source_hash=source_hash, complete=False)

    truncated = len(text) > max_chars
    sent = truncate_head_tail(text, max_chars)
    call = llm or default_llm
    variants = ["A", "B"] if consensus else ["A"]

    runs: list[_Run] = []
    try:
        for variant in variants:
            raw, usage = call(
                build_system_prompt(variant),
                build_user_message(conv, sent, variant),
                MAX_TOKENS,
                _LLMOutput,
            )
            runs.append(_check_run(raw, sent, (usage or {}).get("model")))
    except Exception as e:  # LLM error, invalid JSON, schema failure: never reach the pipeline
        return _failure(conv, "llm_error", f"{type(e).__name__}: {e}")

    final = merge_consensus(runs[0], runs[1]) if consensus else runs[0]
    complete = not truncated and not final.partial
    result = CallRequirements(
        codigo_bdns=conv.codigo_bdns,
        requirements=final.requirements,
        max_per_beneficiary_eur=final.max_eur,
        max_per_beneficiary_quote=final.max_quote,
        intensity_pct=final.pct,
        intensity_quote=final.pct_quote,
        exclusions=final.exclusions,
        legal_basis=final.legal_basis,
        legal_basis_quote=final.legal_basis_quote,
        source_hash=source_hash,
        model=final.model,
        complete=complete,
    )
    logger.info(
        "aid_requirements_extracted",
        codigo=conv.codigo_bdns,
        kept=len(final.requirements),
        drops=final.drops,
        dropped_total=sum(final.drops.values()),
        truncated=truncated,
        partial=final.partial,
        complete=complete,
        consensus=consensus,
    )
    return result


def extract_requirements_cached(
    conv: Convocatoria,
    source_text: str,
    existing: CallRequirements | None,
    llm: LLMCallable | None = None,
    *,
    consensus: bool = True,
    force: bool = False,
) -> tuple[CallRequirements, bool]:
    """Returns (requirements, reused). Skips the LLM when the text is unchanged."""
    if not force and existing is not None and is_cache_hit(existing, source_text):
        logger.info("aid_requirements_cache_hit", codigo=conv.codigo_bdns)
        return existing, True
    return extract_requirements(conv, source_text, llm, consensus=consensus), False


# ── CLI ─────────────────────────────────────────────────────────

def _fetch_boe_text(conv: Convocatoria) -> str:
    if not conv.boe_cve:
        return ""
    from ingestion.boe_client import fetch_item_xml
    from ingestion.html_parser import parse_item_xml

    clean_text, _ = parse_item_xml(fetch_item_xml(conv.boe_cve))
    return clean_text


def _process(conn, conv: Convocatoria, stored_text: str | None, existing, args) -> str:
    from db.aid_requirements_queries import save_requirements

    text = stored_text or ""
    if not text.strip():
        try:
            text = _fetch_boe_text(conv)
        except Exception as e:
            logger.error("aid_source_fetch_failed", codigo=conv.codigo_bdns, error=str(e))
            return "no_source"
    if not text.strip():
        logger.warning("aid_no_source_text", codigo=conv.codigo_bdns)
        return "no_source"
    result, reused = extract_requirements_cached(
        conv, text, existing, consensus=not args.no_consensus, force=args.force
    )
    if args.dry_run:
        print(json.dumps(result.model_dump(mode="json"), ensure_ascii=False, indent=2))
        return "dry_run"
    if reused:
        return "cached"
    if result.source_hash is None:
        return "failed"  # LLM failure: leave unsaved so the next run retries
    save_requirements(conn, conv.codigo_bdns, result, text)
    return "saved"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Extract call requirements with the LLM")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--codigo", help="BDNS code of one convocatoria")
    group.add_argument("--all-missing", action="store_true",
                       help="every convocatoria without (or with stale) requirements")
    parser.add_argument("--dry-run", action="store_true", help="print the result, save nothing")
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--no-consensus", action="store_true", help="single LLM run")
    parser.add_argument("--force", action="store_true", help="ignore the source_hash cache")
    args = parser.parse_args(argv)

    from dotenv import load_dotenv

    load_dotenv()
    from db.aid_requirements_queries import get_for_extraction, list_missing_requirements
    from db.connection import get_pool

    pool = get_pool()
    stats: dict[str, int] = {}
    with pool.connection() as conn:
        if args.codigo:
            row = get_for_extraction(conn, args.codigo)
            rows = [row] if row else []
            if not rows:
                logger.error("convocatoria_not_found", codigo=args.codigo)
                return 1
        else:
            rows = list_missing_requirements(conn, limit=args.limit)
        for conv, stored_text, existing in rows:
            outcome = _process(conn, conv, stored_text, existing, args)
            stats[outcome] = stats.get(outcome, 0) + 1
    logger.info("aid_requirements_run_done", **stats)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
