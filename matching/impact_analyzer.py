"""Claude API fine-grained impact analysis for (regulatory_item, client) pairs."""

import os

import structlog
from pydantic import ValidationError

from db.models import Client
from ingestion.models import RegulatoryItem
from lib.claude_client import call_claude_json
from lib.text import truncate_head_tail
from matching.models import ImpactAnalysisResult, MatchCandidate

logger = structlog.get_logger(__name__)


def _load_system_prompt() -> str:
    path = os.path.join(os.path.dirname(__file__), "..", "prompts", "impact_analysis.txt")
    with open(os.path.normpath(path), encoding="utf-8") as f:
        return f.read()


def _serialize_client_profile(client: Client) -> str:
    """Build a concise Spanish-language client profile string for the prompt."""
    lines = [
        f"Nombre: {client.name}",
        f"CIF: {client.cif}",
        f"Códigos CNAE: {', '.join(client.cnae_codes) if client.cnae_codes else 'N/A'}",
        f"Tipo de entidad: {client.entity_type or 'N/A'}",
        f"Régimen fiscal: {client.tax_regime or 'N/A'}",
        f"Provincia: {client.provincia or 'N/A'}",
        f"Comunidad autónoma: {client.comunidad or 'N/A'}",
        f"Convenio colectivo: {client.convenio_colectivo or 'N/A'}",
        f"Número de empleados: {client.num_employees}",
    ]
    if client.active_regulations:
        lines.append(f"Regulaciones activas: {', '.join(client.active_regulations)}")
    return "\n".join(lines)


def _fmt_list(values: list[str]) -> str:
    return ", ".join(values) if values else "N/A"


def _serialize_extracted_fields(item: RegulatoryItem) -> str:
    """Fields already extracted from the disposición, so the impact analysis
    builds on them instead of re-deriving (and possibly contradicting) them."""
    return "\n".join([
        f"Ámbito geográfico: {_fmt_list(item.geographic_scope)}",
        f"Sectores afectados: {_fmt_list(item.affected_sectors)}",
        f"Tipos de entidad afectados: {_fmt_list(item.affected_entity_types)}",
        f"Convenios colectivos: {_fmt_list(item.convenios_colectivos)}",
        f"Entrada en vigor: {item.effective_date.isoformat() if item.effective_date else 'N/A'}",
        f"Plazo extraído: {item.deadline.isoformat() if item.deadline else 'N/A'}",
        f"Norma modificada: {item.modifies_law or 'N/A'}",
    ])


def build_user_message(
    candidate: MatchCandidate,
    regulatory_item: RegulatoryItem,
    client: Client,
    max_text_chars: int,
) -> str:
    """Build the impact-analysis user message (exposed for tests).

    NOTE: the '--- DISPOSICIÓN NORMATIVA ---' header is also how MOCK_CLAUDE
    mode tells impact calls from extraction calls; keep it.
    """
    body = truncate_head_tail(regulatory_item.full_text or "", max_text_chars)
    reasons_text = "\n".join(candidate.overlap_reasons) if candidate.overlap_reasons else "N/A"

    return f"""--- DISPOSICIÓN NORMATIVA ---
Fecha de publicación (referencia para los plazos): {regulatory_item.publication_date.isoformat()}
Título: {regulatory_item.title}
Departamento: {regulatory_item.department}
Resumen previo: {regulatory_item.ai_summary or 'N/A'}

Campos extraídos:
{_serialize_extracted_fields(regulatory_item)}

<texto_disposicion>
{body}
</texto_disposicion>

--- PERFIL DEL CLIENTE ---
{_serialize_client_profile(client)}

--- MOTIVOS DEL PRE-FILTRO ---
{reasons_text}
"""


def analyze_impact(
    candidate: MatchCandidate,
    regulatory_item: RegulatoryItem,
    client: Client,
    max_text_chars: int = 10_000,
) -> tuple[ImpactAnalysisResult, dict]:
    """
    Send regulatory text + client profile to Claude for fine-grained impact analysis.

    Long texts keep their beginning and end; the middle is dropped.

    Returns:
        (ImpactAnalysisResult, usage_stats)

    Raises:
        ValidationError if Claude's output doesn't match the expected schema.
    """
    system = _load_system_prompt()
    user_message = build_user_message(candidate, regulatory_item, client, max_text_chars)

    logger.info(
        "analyzing_impact",
        regulatory_item_id=str(candidate.regulatory_item_id),
        client_id=str(candidate.client_id),
        text_chars=len(regulatory_item.full_text or ""),
    )

    raw, usage = call_claude_json(
        system, user_message, max_tokens=1024, schema=ImpactAnalysisResult
    )

    try:
        result = ImpactAnalysisResult(**raw)
    except ValidationError as e:
        logger.error(
            "impact_analysis_validation_error",
            regulatory_item_id=str(candidate.regulatory_item_id),
            client_id=str(candidate.client_id),
            errors=e.errors(),
            raw=raw,
        )
        raise

    logger.info(
        "impact_analysis_complete",
        regulatory_item_id=str(candidate.regulatory_item_id),
        client_id=str(candidate.client_id),
        is_affected=result.is_affected,
        confidence=result.confidence,
        priority=result.priority,
        input_tokens=usage.get("input_tokens"),
        output_tokens=usage.get("output_tokens"),
    )

    return result, usage
