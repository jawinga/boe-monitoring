"""Tests for Claude extraction pipeline."""

from unittest.mock import patch

import pytest
from pydantic import ValidationError


_VALID_EXTRACTION = {
    "summary": "Real decreto modifica subvenciones pesqueras.",
    "affected_sectors": ["pesca", "acuicultura"],
    "affected_entity_types": ["todas"],
    "geographic_scope": ["nacional"],
    "effective_date": "2026-03-20",
    "modifies_law": "Real Decreto 1173/2015",
    "deadline": None,
    "relevance_tags": ["pesca", "fondo europeo marítimo"],
}

_SAMPLE_METADATA = {
    "identificador": "BOE-A-2026-6400",
    "titulo": "Real Decreto 213/2026",
    "departamento": "Ministerio de Agricultura, Pesca y Alimentación",
    "fecha_publicacion": "20260319",
}

_MOCK_USAGE = {"input_tokens": 500, "output_tokens": 150, "model": "claude-sonnet-4-6"}


# ── Success path ──────────────────────────────────────────────────────────────

def test_extract_returns_extraction_result():
    from ingestion.extractor import extract_regulatory_item
    from ingestion.models import ExtractionResult

    with patch("ingestion.extractor.call_claude_json", return_value=(_VALID_EXTRACTION, _MOCK_USAGE)):
        result, usage = extract_regulatory_item("Texto de la disposición.", _SAMPLE_METADATA)

    assert isinstance(result, ExtractionResult)
    assert result.summary == "Real decreto modifica subvenciones pesqueras."
    assert "pesca" in result.affected_sectors
    assert result.geographic_scope == ["nacional"]


def test_extract_returns_usage_stats():
    from ingestion.extractor import extract_regulatory_item

    with patch("ingestion.extractor.call_claude_json", return_value=(_VALID_EXTRACTION, _MOCK_USAGE)):
        _, usage = extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert usage["input_tokens"] == 500
    assert usage["output_tokens"] == 150


def test_extract_parses_effective_date():
    from datetime import date

    from ingestion.extractor import extract_regulatory_item

    with patch("ingestion.extractor.call_claude_json", return_value=(_VALID_EXTRACTION, _MOCK_USAGE)):
        result, _ = extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert result.effective_date == date(2026, 3, 20)


def test_extract_null_deadline_becomes_none():
    from ingestion.extractor import extract_regulatory_item

    with patch("ingestion.extractor.call_claude_json", return_value=(_VALID_EXTRACTION, _MOCK_USAGE)):
        result, _ = extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert result.deadline is None


# ── Text truncation ───────────────────────────────────────────────────────────

def test_long_text_is_truncated():
    """Text exceeding max_text_chars must be truncated and marked."""
    from ingestion.extractor import extract_regulatory_item

    long_text = "x" * 20_000  # exceeds default 12k limit
    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_VALID_EXTRACTION, _MOCK_USAGE)

    with patch("ingestion.extractor.call_claude_json", side_effect=fake_claude_json):
        extract_regulatory_item(long_text, _SAMPLE_METADATA)

    assert "[...texto truncado...]" in captured["user"]


def test_short_text_is_not_truncated():
    from ingestion.extractor import extract_regulatory_item

    short_text = "Texto breve."
    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_VALID_EXTRACTION, _MOCK_USAGE)

    with patch("ingestion.extractor.call_claude_json", side_effect=fake_claude_json):
        extract_regulatory_item(short_text, _SAMPLE_METADATA)

    assert "[...texto truncado...]" not in captured["user"]
    assert short_text in captured["user"]


def test_custom_max_text_chars_respected():
    from ingestion.extractor import extract_regulatory_item

    text = "a" * 500
    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_VALID_EXTRACTION, _MOCK_USAGE)

    with patch("ingestion.extractor.call_claude_json", side_effect=fake_claude_json):
        extract_regulatory_item(text, _SAMPLE_METADATA, max_text_chars=100)

    assert "[...texto truncado...]" in captured["user"]


# ── Metadata in user message ──────────────────────────────────────────────────

def test_metadata_fields_appear_in_prompt():
    from ingestion.extractor import extract_regulatory_item

    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_VALID_EXTRACTION, _MOCK_USAGE)

    with patch("ingestion.extractor.call_claude_json", side_effect=fake_claude_json):
        extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert "Real Decreto 213/2026" in captured["user"]
    assert "Ministerio de Agricultura" in captured["user"]
    # Publication date is now given in ISO form, as the reference for relative deadlines
    assert "2026-03-19" in captured["user"]


# ── Validation error ──────────────────────────────────────────────────────────

def test_missing_required_field_raises_validation_error():
    """Claude response missing 'summary' must raise ValidationError."""
    from ingestion.extractor import extract_regulatory_item

    bad_response = {"affected_sectors": ["industria"]}  # no 'summary'

    with patch("ingestion.extractor.call_claude_json", return_value=(bad_response, {})):
        with pytest.raises(ValidationError):
            extract_regulatory_item("Texto.", {"identificador": "BOE-TEST"})


def test_empty_optional_lists_allowed():
    from ingestion.extractor import extract_regulatory_item

    minimal = {
        "summary": "Resumen mínimo.",
        "affected_sectors": [],
        "affected_entity_types": [],
        "geographic_scope": [],
        "effective_date": None,
        "modifies_law": None,
        "deadline": None,
        "relevance_tags": [],
    }

    with patch("ingestion.extractor.call_claude_json", return_value=(minimal, _MOCK_USAGE)):
        result, _ = extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert result.summary == "Resumen mínimo."
    assert result.affected_sectors == []


# ── Schema-validated call (issue #11) ─────────────────────────────────────────

def test_extractor_asks_client_to_validate_against_extraction_schema():
    """The client can only run its correction turn if it knows the schema."""
    from ingestion.extractor import extract_regulatory_item
    from ingestion.models import ExtractionResult

    with patch("ingestion.extractor.call_claude_json",
               return_value=(_VALID_EXTRACTION, _MOCK_USAGE)) as mock_call:
        extract_regulatory_item("Texto.", _SAMPLE_METADATA)

    assert mock_call.call_args.kwargs["schema"] is ExtractionResult
