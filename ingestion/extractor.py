"""Claude API structured extraction for BOE regulatory items."""

import structlog
from pydantic import ValidationError

from ingestion.models import ExtractionResult
from lib.claude_client import call_claude_json

logger = structlog.get_logger(__name__)

PROMPTS_DIR = __file__.replace("ingestion/extractor.py", "prompts")


def _load_system_prompt() -> str:
    import os
    path = os.path.join(os.path.dirname(__file__), "..", "prompts", "extraction.txt")
    with open(os.path.normpath(path)) as f:
        return f.read()


def extract_regulatory_item(
    text: str,
    metadata: dict,
    max_text_chars: int = 12_000,
) -> tuple[ExtractionResult, dict]:
    """
    Send cleaned disposición text to Claude and return structured extraction.

    Returns:
        (ExtractionResult, usage_stats)

    Raises:
        ValidationError if Claude's output doesn't match the schema.
    """
    system = _load_system_prompt()

    title = metadata.get("titulo", "")
    department = metadata.get("departamento", "")
    date = metadata.get("fecha_publicacion", "")

    # Truncate to stay within token limits
    truncated = text[:max_text_chars]
    if len(text) > max_text_chars:
        truncated += "\n[...texto truncado...]"

    user_message = f"""Departamento: {department}
Fecha publicación: {date}
Título: {title}

--- TEXTO DE LA DISPOSICIÓN ---
{truncated}
"""

    logger.info(
        "extracting_item",
        identificador=metadata.get("identificador"),
        text_chars=len(truncated),
    )

    raw, usage = call_claude_json(system, user_message, max_tokens=1024, schema=ExtractionResult)

    try:
        result = ExtractionResult(**raw)
    except ValidationError as e:
        logger.error(
            "extraction_validation_error",
            identificador=metadata.get("identificador"),
            errors=e.errors(),
            raw=raw,
        )
        raise

    return result, usage
