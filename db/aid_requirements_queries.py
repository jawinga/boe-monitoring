"""Load/save of LLM-extracted call requirements (convocatorias.requirements,
source_text, source_hash, requirements_extracted_at; migration 007)."""

from __future__ import annotations

import structlog
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import ValidationError

from ingestion.models import Convocatoria
from matching.models import CallRequirements

logger = structlog.get_logger(__name__)

ExtractionRow = tuple[Convocatoria, str | None, CallRequirements | None]

_CONV_FIELDS = set(Convocatoria.model_fields)


def _parse_requirements(value: object) -> CallRequirements | None:
    if not isinstance(value, dict):
        return None
    try:
        return CallRequirements.model_validate(value)
    except ValidationError:
        logger.warning("stored_requirements_invalid")
        return None


def _row_to_tuple(row: dict) -> ExtractionRow:
    conv = Convocatoria(**{k: v for k, v in row.items() if k in _CONV_FIELDS})
    return conv, row.get("source_text"), _parse_requirements(row.get("requirements"))


def get_for_extraction(conn: Connection, codigo_bdns: str) -> ExtractionRow | None:
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute("SELECT * FROM convocatorias WHERE codigo_bdns = %(c)s", {"c": codigo_bdns})
        row = cur.fetchone()
    return _row_to_tuple(row) if row else None


def get_requirements(conn: Connection, codigo_bdns: str) -> CallRequirements | None:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT requirements FROM convocatorias WHERE codigo_bdns = %(c)s",
            {"c": codigo_bdns},
        )
        row = cur.fetchone()
    return _parse_requirements(row[0]) if row else None


def list_missing_requirements(conn: Connection, limit: int = 100) -> list[ExtractionRow]:
    """Calls never extracted, or whose stored source_text changed since
    (stored hash differs from the sha256 of the current text)."""
    sql = """
        SELECT * FROM convocatorias
        WHERE requirements IS NULL
           OR (source_text IS NOT NULL
               AND source_hash IS DISTINCT FROM encode(sha256(convert_to(source_text, 'UTF8')), 'hex'))
        ORDER BY COALESCE(fecha_fin_solicitud, fecha_fin_calculada) DESC NULLS LAST, codigo_bdns
        LIMIT %(limit)s
    """
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"limit": limit})
        return [_row_to_tuple(r) for r in cur.fetchall()]


def save_requirements(
    conn: Connection, codigo_bdns: str, req: CallRequirements, source_text: str
) -> bool:
    """Persist an extraction. Failures (source_hash None) are not saved, so the
    call stays 'missing' and is retried."""
    if req.source_hash is None:
        return False
    sql = """
        UPDATE convocatorias SET
            requirements = %(requirements)s,
            source_text = %(source_text)s,
            source_hash = %(source_hash)s,
            requirements_extracted_at = now(),
            updated_at = now()
        WHERE codigo_bdns = %(codigo)s
    """
    with conn.cursor() as cur:
        cur.execute(sql, {
            "requirements": Jsonb(req.model_dump(mode="json")),
            "source_text": source_text,
            "source_hash": req.source_hash,
            "codigo": codigo_bdns,
        })
        updated = cur.rowcount > 0
    conn.commit()
    return updated
