"""Claude API fine-grained impact analysis for (regulatory_item, client) pairs."""

import os

import structlog
from pydantic import ValidationError

from db.models import Client
from ingestion.models import RegulatoryItem
from lib.claude_client import call_claude_json
from matching.models import ImpactAnalysisResult, MatchCandidate

logger = structlog.get_logger(__name__)


def _load_system_prompt() -> str:
    path = os.path.join(os.path.dirname(__file__), "..", "prompts", "impact_analysis.txt")
    with open(os.path.normpath(path)) as f:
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


def analyze_impact(
    candidate: MatchCandidate,
    regulatory_item: RegulatoryItem,
    client: Client,
    max_text_chars: int = 10_000,
) -> tuple[ImpactAnalysisResult, dict]:
    """
    Send regulatory text + client profile to Claude for fine-grained impact analysis.

    Returns:
        (ImpactAnalysisResult, usage_stats)

    Raises:
        ValidationError if Claude's output doesn't match the expected schema.
    """
    system = _load_system_prompt()

    # Truncate full text to stay within token limits
    full_text = regulatory_item.full_text or ""
    truncated = full_text[:max_text_chars]
    if len(full_text) > max_text_chars:
        truncated += "\n[...texto truncado...]"

    # Build user message with three sections
    reasons_text = "\n".join(candidate.overlap_reasons) if candidate.overlap_reasons else "N/A"

    user_message = f"""--- DISPOSICIÓN NORMATIVA ---
Título: {regulatory_item.title}
Departamento: {regulatory_item.department}
Fecha publicación: {regulatory_item.publication_date}
Resumen previo: {regulatory_item.ai_summary or 'N/A'}

{truncated}

--- PERFIL DEL CLIENTE ---
{_serialize_client_profile(client)}

--- MOTIVOS DEL PRE-FILTRO ---
{reasons_text}
"""

    logger.info(
        "analyzing_impact",
        regulatory_item_id=str(candidate.regulatory_item_id),
        client_id=str(candidate.client_id),
        text_chars=len(truncated),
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
