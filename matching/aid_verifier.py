"""Adversarial LLM verifier for ayudas candidates (see docs/ayudas-contract.md).

An independent reviewer audits each (call, client, deterministic checks)
candidate before a gestor sees it. Its job is to find reasons the match is
wrong or over-claimed. It can only downgrade confidence; it never raises an
exception into the pipeline and never fails open to 'confirma'.

Guardrails applied in code, whatever the model says:
- unknown contradicted_check_keys are dropped;
- 'confirma' requires every check to be 'cumple', complete requirements and no
  contradicted check; otherwise it is coerced to 'duda';
- invalid output / exceptions -> 'duda' ("Verificación automática no disponible");
- with samples > 1 the most conservative verdict wins (rechaza > duda > confirma).
"""

import json
import os
from collections.abc import Callable
from typing import Any, Literal

import structlog
from pydantic import BaseModel, ValidationError

from db.models import Client
from ingestion.models import Convocatoria
from lib.claude_client import call_claude_json
from lib.text import truncate_head_tail
from matching.models import AidMatch, CallRequirements, RequirementCheck, VerifierVerdict

logger = structlog.get_logger(__name__)

UNAVAILABLE_REASON = "Verificación automática no disponible"
MAX_REASONS = 3
MAX_MISSING_INFO = 8
MAX_ITEM_CHARS = 400
DEFAULT_MAX_TOKENS = 700
DEFAULT_MAX_TEXT_CHARS = 6_000

# Metadata keys the verifier must always see, even when absent ("no consta"),
# so unknown data is visible rather than silently omitted.
_KNOWN_METADATA = (
    "facturacion_anual",
    "fecha_constitucion",
    "tamano_pyme",
    "de_minimis_usado_eur",
    "al_corriente_aeat_ss",
)

_SEVERITY: dict[str, int] = {"confirma": 0, "duda": 1, "rechaza": 2}

LLMCallable = Callable[[str, str, int, Any], tuple[dict, dict]]

_PROMPTS_DIR = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "prompts"))


class VerifierOutput(BaseModel):
    """Schema the LLM must produce. Lenient on list lengths: code trims them."""

    verdict: Literal["confirma", "duda", "rechaza"]
    reasons: list[str] = []
    contradicted_check_keys: list[str] = []
    missing_info: list[str] = []


# --- Prompt composition -------------------------------------------------------

def load_skills() -> list[tuple[str, str]]:
    """Skill files (name, text), sorted by file name."""
    skills_dir = os.path.join(_PROMPTS_DIR, "aid_verifier_skills")
    out: list[tuple[str, str]] = []
    for name in sorted(os.listdir(skills_dir)):
        if name.endswith(".txt"):
            with open(os.path.join(skills_dir, name), encoding="utf-8") as f:
                out.append((name, f.read().strip()))
    return out


def build_system_prompt() -> str:
    """role + eligibility skills (files sorted) + rules, schema and few-shot examples."""
    with open(os.path.join(_PROMPTS_DIR, "aid_verifier.txt"), encoding="utf-8") as f:
        master = f.read().strip()
    skills = "\n\n".join(text for _, text in load_skills())
    return f"{skills}\n\n{master}\n"


# --- Input builder ------------------------------------------------------------

def _na(value: object) -> str:
    return "no consta" if value in (None, "", [], {}) else str(value)


def _serialize_call(conv: Convocatoria, match: AidMatch, max_text_chars: int) -> str:
    sectors = "; ".join(
        f"{s.get('codigo', '?')} {s.get('descripcion', '')}".strip() for s in conv.sectores
    )
    organo = " / ".join(o for o in (conv.organo_nivel1, conv.organo_nivel2, conv.organo_nivel3) if o)
    deadline = match.deadline.isoformat() if match.deadline else "no consta"
    deadline_note = " (calculado del texto: verificar)" if match.deadline_verify else " (BDNS)"
    lines = [
        f"Código BDNS: {conv.codigo_bdns}",
        f"Título: {conv.titulo}",
        f"Órgano: {_na(organo)}",
        f"Tipo de convocatoria: {_na(conv.tipo_convocatoria)}",
        f"Tipos de beneficiarios (BDNS): {_na('; '.join(conv.tipos_beneficiarios))}",
        f"Sectores (BDNS): {sectors or 'la convocatoria no lista sectores (no implica que no haya restricciones: revisa el texto)'}",
        f"Regiones (BDNS): {_na('; '.join(conv.regiones))}",
        f"Fondos: {_na('; '.join(conv.fondos))}",
        f"Inicio de solicitudes: {conv.fecha_inicio_solicitud.isoformat() if conv.fecha_inicio_solicitud else 'no consta'}",
        f"Fin de solicitudes: {deadline}{deadline_note}",
        f"Presupuesto total de la convocatoria (NO es lo que recibiría el cliente): {match.amount_display}",
    ]
    if match.max_per_beneficiary_display:
        lines.append(
            f"Máximo por beneficiario: {match.max_per_beneficiary_display} "
            f"(cita: «{match.max_per_beneficiary_quote or 'sin cita verificada'}»)"
        )
    finalidad = truncate_head_tail(conv.descripcion_finalidad or "", max_text_chars)
    lines.append(f"<texto_convocatoria>\n{finalidad or 'no consta'}\n</texto_convocatoria>")
    return "\n".join(lines)


def _serialize_requirements(requirements: CallRequirements | None, max_text_chars: int) -> str:
    if requirements is None:
        return "Requisitos extraídos: NO DISPONIBLES (tratar como incompletos)"
    lines = [
        f"Requisitos completos: {'sí' if requirements.complete else 'NO (texto truncado o ausente)'}"
    ]
    for r in requirements.requirements:
        bounds = []
        if r.min_value is not None:
            bounds.append(f"mín {r.min_value:g}")
        if r.max_value is not None:
            bounds.append(f"máx {r.max_value:g}")
        extra = f" [{', '.join(bounds)}{' ' + r.unit if r.unit else ''}]" if bounds else ""
        lines.append(f"- [{r.key}] ({r.kind}) {r.label}{extra}: «{truncate_head_tail(r.quote, 500)}»")
    if not requirements.requirements:
        lines.append("- (ningún requisito extraído)")
    if requirements.exclusions:
        lines.append("Exclusiones citadas en el texto:")
        lines.extend(f"- «{truncate_head_tail(q, 500)}»" for q in requirements.exclusions)
    else:
        lines.append("Exclusiones citadas en el texto: ninguna extraída")
    if requirements.legal_basis:
        lines.append(
            f"Régimen jurídico declarado: {requirements.legal_basis} "
            f"(cita: «{requirements.legal_basis_quote or 'sin cita'}»)"
        )
    else:
        lines.append("Régimen jurídico: NO CONSTA en el texto (RGEC, minimis u otro)")
    if requirements.max_per_beneficiary_eur is not None:
        lines.append(
            f"Máximo por beneficiario extraído: {requirements.max_per_beneficiary_eur:g} € "
            f"(cita: «{requirements.max_per_beneficiary_quote or 'sin cita'}»)"
        )
    if requirements.intensity_pct is not None:
        lines.append(
            f"Intensidad de ayuda extraída: {requirements.intensity_pct:g} % "
            f"(cita: «{requirements.intensity_quote or 'sin cita'}»)"
        )
    return "\n".join(lines)


def _serialize_client(client: Client) -> str:
    """Client profile WITHOUT name/CIF (not needed to audit eligibility)."""
    meta = dict(client.metadata or {})
    lines = [
        f"CNAE: {_na(', '.join(client.cnae_codes))}",
        f"Tipo de entidad: {_na(client.entity_type)}",
        f"Régimen fiscal: {_na(client.tax_regime)}",
        f"Provincia: {_na(client.provincia)}",
        f"Comunidad autónoma: {_na(client.comunidad)}",
        f"Convenio colectivo: {_na(client.convenio_colectivo)}",
        f"Número de empleados: {client.num_employees}",
    ]
    for key in _KNOWN_METADATA:
        lines.append(f"{key}: {_na(meta.pop(key, None))}")
    for key in sorted(meta):
        value = json.dumps(meta[key], ensure_ascii=False, default=str)
        lines.append(f"{key}: {truncate_head_tail(value, 200)}")
    return "\n".join(lines)


def _serialize_check(check: RequirementCheck) -> str:
    parts = [
        f"[{check.key}] {check.status.upper()} | {check.kind} | {check.label} | fuente: {check.source}",
        f"  valor del cliente: {_na(check.client_value)}",
    ]
    if check.evidence_quote:
        parts.append(f"  cita: «{truncate_head_tail(check.evidence_quote, 500)}»")
    if check.status == "desconocido":
        parts.append(f"  dato a pedir al cliente: {_na(check.needs_client_field)}")
    return "\n".join(parts)


def build_user_message(
    conv: Convocatoria,
    client: Client,
    match: AidMatch,
    requirements: CallRequirements | None,
    max_text_chars: int = DEFAULT_MAX_TEXT_CHARS,
    reverse_checks: bool = False,
) -> str:
    """User message for the verifier. fit_score is deliberately not included
    (avoid anchoring the reviewer on the pipeline's own confidence)."""
    checks = list(reversed(match.checks)) if reverse_checks else list(match.checks)
    counts = {s: sum(1 for c in match.checks if c.status == s) for s in ("cumple", "no_cumple", "desconocido")}
    checks_text = "\n".join(_serialize_check(c) for c in checks) or "(sin comprobaciones)"
    reasons = "\n".join(f"- {r}" for r in match.fit_reasons) or "- ninguno"
    failed = "\n".join(f"- {r}" for r in match.failed_requirements) or "- ninguno"
    return f"""--- CONVOCATORIA ---
{_serialize_call(conv, match, max_text_chars)}

--- REQUISITOS EXTRAÍDOS DEL TEXTO ---
{_serialize_requirements(requirements, max_text_chars)}

--- PERFIL DEL CLIENTE ---
{_serialize_client(client)}

--- COMPROBACIONES DETERMINISTAS (cumple: {counts['cumple']}, no_cumple: {counts['no_cumple']}, desconocido: {counts['desconocido']}) ---
{checks_text}

--- MOTIVOS DEL PRE-FILTRO ---
{reasons}

--- PENDIENTES SEGÚN EL PRE-FILTRO ---
{failed}

Audita este encaje de forma adversarial y responde solo con el JSON del esquema.
"""


# --- LLM plumbing -------------------------------------------------------------

def _default_llm(system: str, user: str, max_tokens: int, schema: Any) -> tuple[dict, dict]:
    return call_claude_json(system, user, max_tokens=max_tokens, schema=schema)


def _trim(items: list[str], limit: int) -> list[str]:
    out: list[str] = []
    for item in items:
        text = str(item).strip()
        if text and text not in out:
            out.append(text[:MAX_ITEM_CHARS])
        if len(out) >= limit:
            break
    return out


def _fallback(reason: str = UNAVAILABLE_REASON) -> VerifierVerdict:
    return VerifierVerdict(verdict="duda", reasons=[reason], missing_info=["Revisar el encaje manualmente"])


# --- Guardrails ---------------------------------------------------------------

def apply_guardrails(
    verdict: VerifierVerdict,
    match: AidMatch,
    requirements: CallRequirements | None,
) -> VerifierVerdict:
    """Deterministic post-processing. Idempotent; can only keep or lower confidence."""
    known = {c.key for c in match.checks}
    keys: list[str] = []
    for key in verdict.contradicted_check_keys:
        if key not in known:
            logger.warning("verifier_unknown_check_key", key=key)
        elif key not in keys:
            keys.append(key)

    reasons = _trim(verdict.reasons, MAX_REASONS)
    missing = _trim(verdict.missing_info, MAX_MISSING_INFO)
    label = verdict.verdict

    if label == "confirma":
        not_ok = [c for c in match.checks if c.status != "cumple"]
        problems: list[str] = []
        if not match.checks:
            problems.append("No hay comprobaciones que respalden el encaje")
        if not_ok:
            problems.append(
                "Hay comprobaciones sin cumplir o sin verificar: " + ", ".join(c.key for c in not_ok)
            )
        if requirements is None or not requirements.complete:
            problems.append("Los requisitos de la convocatoria están incompletos")
        if keys:
            problems.append("El verificador contradice: " + ", ".join(keys))
        if problems:
            logger.info("verifier_confirma_coerced", problems=problems)
            label = "duda"
            # The model's "all fine" reasons no longer apply: report why we downgraded.
            reasons = _trim(problems, MAX_REASONS)
            for c in not_ok:
                item = c.needs_client_field or c.label
                if item not in missing:
                    missing.append(item)
            missing = _trim(missing, MAX_MISSING_INFO)

    if label in ("duda", "rechaza") and not reasons:
        reasons = ["El verificador no detalló el motivo: revisar manualmente"]

    return VerifierVerdict(
        verdict=label,
        reasons=reasons,
        contradicted_check_keys=keys,
        missing_info=missing,
        model=verdict.model,
    )


def combine_verdicts(verdicts: list[VerifierVerdict]) -> VerifierVerdict:
    """Most conservative verdict wins (rechaza > duda > confirma).

    Reasons come from the samples that carry the winning verdict (deduplicated,
    max 3); contradicted keys and missing info are the union of all samples.
    """
    if not verdicts:
        return _fallback()
    worst = max(_SEVERITY[v.verdict] for v in verdicts)
    label = next(k for k, s in _SEVERITY.items() if s == worst)
    winners = [v for v in verdicts if v.verdict == label]
    reasons = _trim([r for v in winners for r in v.reasons], MAX_REASONS)
    keys = list(dict.fromkeys(k for v in verdicts for k in v.contradicted_check_keys))
    missing = _trim([m for v in verdicts for m in v.missing_info], MAX_MISSING_INFO)
    return VerifierVerdict(
        verdict=label,
        reasons=reasons,
        contradicted_check_keys=keys,
        missing_info=missing,
        model=next((v.model for v in verdicts if v.model), None),
    )


# --- Public API ---------------------------------------------------------------

def _verify_once(
    system: str,
    user: str,
    match: AidMatch,
    requirements: CallRequirements | None,
    llm: LLMCallable,
    max_tokens: int,
) -> VerifierVerdict:
    try:
        raw, usage = llm(system, user, max_tokens, VerifierOutput)
        out = VerifierOutput.model_validate(raw)
    except ValidationError as e:
        logger.error("verifier_invalid_output", errors=e.errors()[:3])
        return _fallback()
    except Exception as e:  # noqa: BLE001 - the verifier must never raise into the pipeline
        logger.error("verifier_llm_error", error=str(e), error_type=type(e).__name__)
        return _fallback()
    model = usage.get("model") if isinstance(usage, dict) else None
    verdict = VerifierVerdict(
        verdict=out.verdict,
        reasons=out.reasons,
        contradicted_check_keys=out.contradicted_check_keys,
        missing_info=out.missing_info,
        model=model,
    )
    return apply_guardrails(verdict, match, requirements)


def verify_match(
    conv: Convocatoria,
    client: Client,
    match: AidMatch,
    requirements: CallRequirements | None,
    llm: LLMCallable | None = None,
    samples: int = 1,
    max_text_chars: int = DEFAULT_MAX_TEXT_CHARS,
    max_tokens: int = DEFAULT_MAX_TOKENS,
) -> VerifierVerdict:
    """Audit one candidate. Never raises; never fails open to 'confirma'.

    samples > 1 runs independent reviews (the checks are listed in reverse
    order on the 2nd, 4th... sample to decorrelate them) and keeps the most
    conservative verdict. A failed sample counts as 'duda'.
    """
    try:
        call = llm or _default_llm
        system = build_system_prompt()
        verdicts: list[VerifierVerdict] = []
        for i in range(max(1, samples)):
            user = build_user_message(
                conv, client, match, requirements, max_text_chars, reverse_checks=bool(i % 2)
            )
            verdicts.append(_verify_once(system, user, match, requirements, call, max_tokens))
        result = verdicts[0] if len(verdicts) == 1 else combine_verdicts(verdicts)
        return apply_guardrails(result, match, requirements)
    except Exception as e:  # noqa: BLE001
        logger.error("verifier_unexpected_error", error=str(e), error_type=type(e).__name__)
        return _fallback()


def render_spanish_summary(verdict: VerifierVerdict) -> str:
    """One-sentence Spanish summary for the UI (no scores, no promises)."""
    first = verdict.reasons[0].rstrip(". ") if verdict.reasons else ""
    if verdict.verdict == "confirma":
        return "La revisión automática no ha encontrado obstáculos; el gestor debe confirmar los requisitos antes de contactar al cliente."
    if verdict.verdict == "rechaza":
        return f"La revisión automática ve una posible incompatibilidad: {first}." if first else "La revisión automática ve una posible incompatibilidad."
    if verdict.missing_info:
        return f"Hay dudas que verificar antes de llamar al cliente: {verdict.missing_info[0].rstrip('. ')}."
    return f"Hay dudas que verificar antes de llamar al cliente: {first}." if first else "Hay dudas que verificar antes de llamar al cliente."
