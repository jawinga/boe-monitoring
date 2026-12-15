"""Claude API structured extraction for BOE regulatory items."""

from pathlib import Path

import structlog
from pydantic import ValidationError

from ingestion.models import ExtractionResult
from lib.claude_client import call_claude_json
from lib.dates import parse_flexible_date
from lib.text import truncate_head_tail

logger = structlog.get_logger(__name__)

_PROMPT_PATH = Path(__file__).resolve().parent.parent / "prompts" / "extraction.txt"


def _load_system_prompt() -> str:
    return _PROMPT_PATH.read_text(encoding="utf-8")


def _iso_date(raw: str) -> str:
    """'20260319' → '2026-03-19'. Falls back to the raw value if unparseable,
    so the prompt always gets an explicit reference date when one exists."""
    try:
        parsed = parse_flexible_date(raw)
    except ValueError:
        return raw
    return parsed.isoformat() if parsed else ""


def build_user_message(text: str, metadata: dict, max_text_chars: int) -> str:
    """Build the extraction user message (exposed for tests)."""
    title = metadata.get("titulo", "")
    department = metadata.get("departamento", "")
    rango = metadata.get("rango", "")
    pub_date = _iso_date(metadata.get("fecha_publicacion", "")) or "desconocida"

    body = truncate_head_tail(text, max_text_chars)

    return f"""Fecha de publicación: {pub_date}
Departamento: {department}
Rango: {rango or 'N/A'}
Título: {title}

<texto_disposicion>
{body}
</texto_disposicion>
"""


def extract_regulatory_item(
    text: str,
    metadata: dict,
    max_text_chars: int = 12_000,
) -> tuple[ExtractionResult, dict]:
    """
    Send cleaned disposición text to Claude and return structured extraction.

    Long texts keep their beginning and end (where the entry into force and
    deadlines usually are); the middle is dropped.

    Returns:
        (ExtractionResult, usage_stats)

    Raises:
        ValidationError if Claude's output doesn't match the schema.
    """
    system = _load_system_prompt()
    user_message = build_user_message(text, metadata, max_text_chars)

    logger.info(
        "extracting_item",
        identificador=metadata.get("identificador"),
        text_chars=len(text),
        truncated=len(text) > max_text_chars,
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
