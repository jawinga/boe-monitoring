"""Tests for the LLM harness: prompt files, message construction, truncation,
date parsing and the relevance gate (issue #12). No real Claude calls."""

import re
import uuid
from datetime import date
from pathlib import Path
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from db.models import Client
from ingestion.extractor import build_user_message as build_extraction_message
from ingestion.models import ExtractionResult, RegulatoryItem
from lib.dates import parse_flexible_date
from lib.text import TRUNCATION_MARKER, truncate_head_tail
from matching.coarse_filter import _normalize_entity, _normalize_geo, coarse_filter
from matching.impact_analyzer import build_user_message as build_impact_message
from matching.models import ImpactAnalysisResult, MatchCandidate

PROMPTS = Path(__file__).resolve().parent.parent / "prompts"


# ── Head + tail truncation ────────────────────────────────────────────────────

def _law(articulado_chars: int) -> str:
    return (
        "Real Decreto por el que se regula X.\n"
        + "Artículo. " * (articulado_chars // 10)
        + "\nDisposición final única. Entrada en vigor. "
        "El presente real decreto entrará en vigor el día siguiente al de su publicación."
    )


def test_short_text_is_untouched():
    assert truncate_head_tail("corto", 100) == "corto"


def test_long_text_keeps_beginning_and_end():
    """Regression: text[:N] dropped the 'entrada en vigor' clause at the end."""
    out = truncate_head_tail(_law(50_000), 12_000)

    assert out.startswith("Real Decreto por el que se regula X.")
    assert "entrará en vigor el día siguiente al de su publicación" in out
    assert TRUNCATION_MARKER in out
    assert len(out) < 12_000 + 200  # only the marker is added


def test_extraction_message_keeps_final_provisions_of_long_law():
    msg = build_extraction_message(_law(50_000), {"fecha_publicacion": "20260319"}, 12_000)
    assert "Disposición final única" in msg


def test_impact_message_keeps_final_provisions_of_long_law():
    item = _item(full_text=_law(50_000))
    msg = build_impact_message(_candidate(item), item, _client(), 10_000)
    assert "Disposición final única" in msg


# ── Message construction ──────────────────────────────────────────────────────

def test_extraction_message_gives_iso_publication_date_and_tags():
    msg = build_extraction_message(
        "Texto.", {"fecha_publicacion": "20260319", "rango": "Orden", "titulo": "T"}, 1000
    )
    assert "Fecha de publicación: 2026-03-19" in msg
    assert "Rango: Orden" in msg
    assert "<texto_disposicion>\nTexto.\n</texto_disposicion>" in msg


def _item(**kwargs) -> RegulatoryItem:
    base = dict(
        id=uuid.uuid4(), publication_date=date(2026, 3, 19), section="1",
        department="Ministerio de Hacienda", title="Orden HAC/1/2026",
        identificador="BOE-A-2026-1", full_text="Texto de la orden.",
        geographic_scope=["nacional"], affected_entity_types=["todas"],
        effective_date=date(2026, 3, 20), deadline=date(2026, 4, 20),
        modifies_law="Ley 37/1992, del IVA",
    )
    base.update(kwargs)
    return RegulatoryItem(**base)


def _client() -> Client:
    return Client(id=uuid.uuid4(), gestoria_id=uuid.uuid4(), cif="B1", name="Cliente SL")


def _candidate(item) -> MatchCandidate:
    return MatchCandidate(regulatory_item_id=item.id, client_id=uuid.uuid4(), coarse_score=0.5)


def test_impact_message_includes_extracted_fields():
    """Regression: impact analysis never saw what extraction had found."""
    item = _item()
    msg = build_impact_message(_candidate(item), item, _client(), 10_000)

    assert "Fecha de publicación (referencia para los plazos): 2026-03-19" in msg
    assert "Entrada en vigor: 2026-03-20" in msg
    assert "Plazo extraído: 2026-04-20" in msg
    assert "Norma modificada: Ley 37/1992, del IVA" in msg
    assert "Ámbito geográfico: nacional" in msg
    assert "<texto_disposicion>" in msg


def test_impact_message_keeps_mock_mode_header():
    """MOCK_CLAUDE uses this header to tell impact calls from extraction calls."""
    item = _item()
    assert "--- DISPOSICIÓN NORMATIVA ---" in build_impact_message(
        _candidate(item), item, _client(), 10_000
    )


# ── Date parsing ──────────────────────────────────────────────────────────────

@pytest.mark.parametrize("raw", [
    "2026-03-15", "15/03/2026", "15-03-2026", "20260315", "2026/03/15",
    "2026-03-15T00:00:00", date(2026, 3, 15),
])
def test_flexible_date_formats(raw):
    assert parse_flexible_date(raw) == date(2026, 3, 15)


@pytest.mark.parametrize("raw", [None, "", "null", "None", "N/A"])
def test_flexible_date_null_values(raw):
    assert parse_flexible_date(raw) is None


def test_extraction_accepts_spanish_date_format():
    """Regression: '15/03/2026' was silently turned into None."""
    result = ExtractionResult(summary="s", effective_date="15/03/2026")
    assert result.effective_date == date(2026, 3, 15)


def test_unparseable_date_is_an_error_not_silently_dropped():
    """An error lets the Claude client's correction turn fix the date."""
    with pytest.raises(ValidationError):
        ExtractionResult(summary="s", deadline="el mes que viene")
    with pytest.raises(ValidationError):
        ImpactAnalysisResult(is_affected=True, confidence=0.5, deadline="pronto")


def test_null_confidence_is_a_validation_error_not_a_crash():
    with pytest.raises(ValidationError):
        ImpactAnalysisResult(is_affected=True, confidence=None)


# ── Relevance gate ────────────────────────────────────────────────────────────

def test_relevance_defaults_to_true():
    assert ExtractionResult(summary="s").relevant_for_businesses is True


def test_irrelevant_item_produces_no_candidates():
    """Regression: 'nacional + todas' items reached every client (cost explosion)."""
    item = _item(relevant_for_businesses=False)
    clients = [_client() for _ in range(5)]

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        assert coarse_filter(item, clients) == []


def test_relevant_universal_item_still_reaches_clients():
    item = _item(relevant_for_businesses=True)
    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        assert len(coarse_filter(item, [_client()])) == 1


def test_upsert_regulatory_item_stores_relevance():
    from unittest.mock import MagicMock

    from db.queries import upsert_regulatory_item

    conn = MagicMock()
    cursor = conn.cursor.return_value.__enter__.return_value
    upsert_regulatory_item(conn, _item(relevant_for_businesses=False))
    sql, params = cursor.execute.call_args[0]

    assert "%(relevant_for_businesses)s" in sql
    assert params["relevant_for_businesses"] is False


# ── Prompt files stay in sync with the code ───────────────────────────────────

def _schema_keys(prompt: str) -> set[str]:
    block = prompt[prompt.index("{"): prompt.index("}", prompt.index("{")) + 1]
    return set(re.findall(r'"(\w+)":', block))


def test_extraction_prompt_lists_every_model_field():
    prompt = (PROMPTS / "extraction.txt").read_text(encoding="utf-8")
    assert _schema_keys(prompt) == set(ExtractionResult.model_fields)


def test_impact_prompt_lists_every_model_field():
    prompt = (PROMPTS / "impact_analysis.txt").read_text(encoding="utf-8")
    assert _schema_keys(prompt) == set(ImpactAnalysisResult.model_fields)


def test_prompt_entity_vocabulary_is_understood_by_coarse_filter():
    """Every entity type the prompt allows must survive normalisation unchanged
    or map to a client-side value, otherwise the filter can never match it."""
    prompt = (PROMPTS / "extraction.txt").read_text(encoding="utf-8")
    line = next(ln for ln in prompt.splitlines() if "Usa SOLO estos valores" in ln)
    allowed = re.findall(r'"([^"]+)"', line)

    assert allowed, "entity vocabulary not found in prompt"
    for value in allowed:
        # The prompt's own values must be canonical (normalising is a no-op).
        assert _normalize_entity(value) == value.lower(), value


def test_prompt_comunidades_are_known_to_coarse_filter():
    from matching.coarse_filter import _PROVINCE_TO_CCAA

    prompt = (PROMPTS / "extraction.txt").read_text(encoding="utf-8")
    line = next(ln for ln in prompt.splitlines() if ln.strip().startswith("- Si es autonómica"))
    comunidades = re.findall(r'"([^"]+)"', line.split("provincias:")[0])

    known = set(_PROVINCE_TO_CCAA.values())
    assert len(comunidades) == 19
    for name in comunidades:
        assert _normalize_geo(name) in known, name


@pytest.mark.parametrize("name", ["extraction.txt", "impact_analysis.txt"])
def test_prompts_tell_model_to_use_publication_date_for_deadlines(name):
    prompt = (PROMPTS / name).read_text(encoding="utf-8")
    assert "fecha de publicación" in prompt.lower()
    assert "<texto_disposicion>" in prompt
