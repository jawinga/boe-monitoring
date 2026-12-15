"""Tests for impact analysis."""

import uuid
from datetime import date
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from db.models import Client
from ingestion.models import RegulatoryItem
from matching.impact_analyzer import _serialize_client_profile, analyze_impact
from matching.models import MatchCandidate

_GESTORIA_ID = uuid.uuid4()


def _make_client(**kwargs) -> Client:
    defaults = dict(
        id=uuid.uuid4(),
        gestoria_id=_GESTORIA_ID,
        cif="B12345678",
        name="Restaurante La Tasca SL",
        cnae_codes=["5610"],
        entity_type="SL",
        tax_regime="simplificado",
        provincia="Sevilla",
        comunidad="Andalucía",
        convenio_colectivo="Hostelería Sevilla",
        num_employees=8,
    )
    defaults.update(kwargs)
    return Client(**defaults)


def _make_item(**kwargs) -> RegulatoryItem:
    defaults = dict(
        id=uuid.uuid4(),
        source="BOE",
        publication_date=date(2026, 3, 19),
        section="1",
        department="Ministerio de Trabajo y Economía Social",
        title="Real Decreto sobre salario mínimo interprofesional 2026",
        full_text="El salario mínimo interprofesional queda fijado en 1.184 euros mensuales...",
        identificador="BOE-A-2026-TEST",
        affected_sectors=["hostelería", "comercio"],
        affected_entity_types=["todas"],
        geographic_scope=["nacional"],
    )
    defaults.update(kwargs)
    return RegulatoryItem(**defaults)


def _make_candidate(item: RegulatoryItem, client: Client) -> MatchCandidate:
    return MatchCandidate(
        regulatory_item_id=item.id,
        client_id=client.id,
        coarse_score=0.8,
        overlap_reasons=["Geographic: nacional", "Entity type: todas"],
    )


_AFFECTED_RESPONSE = {
    "is_affected": True,
    "confidence": 0.9,
    "specific_obligation": "Actualizar tablas salariales del convenio de hostelería.",
    "required_action": "Revisar nóminas y actualizar salarios antes del 31 de marzo.",
    "deadline": "2026-03-31",
    "non_compliance_risk": "Sanción de hasta 6.251€ por infracción grave.",
    "priority": "alta",
    "impact_summary": "El nuevo SMI afecta directamente a los trabajadores a jornada completa.",
}

_NOT_AFFECTED_RESPONSE = {
    "is_affected": False,
    "confidence": 0.1,
    "specific_obligation": None,
    "required_action": None,
    "deadline": None,
    "non_compliance_risk": None,
    "priority": "informativa",
    "impact_summary": "Esta empresa no está afectada por la presente disposición.",
}

_MOCK_USAGE = {"input_tokens": 800, "output_tokens": 200, "model": "claude-sonnet-4-6"}


# ── _serialize_client_profile ─────────────────────────────────────────────────

def test_serialize_includes_name_and_cif():
    client = _make_client()
    profile = _serialize_client_profile(client)
    assert "Restaurante La Tasca SL" in profile
    assert "B12345678" in profile


def test_serialize_includes_cnae_codes():
    client = _make_client(cnae_codes=["5610", "5630"])
    profile = _serialize_client_profile(client)
    assert "5610" in profile
    assert "5630" in profile


def test_serialize_includes_entity_type_and_province():
    client = _make_client()
    profile = _serialize_client_profile(client)
    assert "SL" in profile
    assert "Sevilla" in profile
    assert "Andalucía" in profile


def test_serialize_includes_employee_count():
    client = _make_client(num_employees=25)
    profile = _serialize_client_profile(client)
    assert "25" in profile


def test_serialize_includes_active_regulations():
    client = _make_client(active_regulations=["RD 1/2025", "Ley 35/2006"])
    profile = _serialize_client_profile(client)
    assert "RD 1/2025" in profile
    assert "Ley 35/2006" in profile


def test_serialize_handles_missing_optional_fields():
    client = _make_client(
        convenio_colectivo=None,
        provincia=None,
        comunidad=None,
        tax_regime=None,
    )
    # Should not raise
    profile = _serialize_client_profile(client)
    assert "N/A" in profile


# ── analyze_impact — success paths ────────────────────────────────────────────

def test_analyze_impact_returns_impact_analysis_result():
    from matching.models import ImpactAnalysisResult

    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    with patch("matching.impact_analyzer.call_claude_json", return_value=(_AFFECTED_RESPONSE, _MOCK_USAGE)):
        result, usage = analyze_impact(candidate, item, client)

    assert isinstance(result, ImpactAnalysisResult)
    assert result.is_affected is True


def test_analyze_impact_affected_fields():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    with patch("matching.impact_analyzer.call_claude_json", return_value=(_AFFECTED_RESPONSE, _MOCK_USAGE)):
        result, _ = analyze_impact(candidate, item, client)

    assert result.confidence == pytest.approx(0.9)
    assert result.priority == "alta"
    assert result.deadline == date(2026, 3, 31)
    assert "SMI" in result.impact_summary


def test_analyze_impact_returns_usage_stats():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    with patch("matching.impact_analyzer.call_claude_json", return_value=(_AFFECTED_RESPONSE, _MOCK_USAGE)):
        _, usage = analyze_impact(candidate, item, client)

    assert usage["input_tokens"] == 800
    assert usage["output_tokens"] == 200


def test_analyze_impact_not_affected():
    client = _make_client(cnae_codes=["6201"])  # software — unrelated
    item = _make_item(affected_sectors=["hostelería"])
    candidate = _make_candidate(item, client)

    with patch("matching.impact_analyzer.call_claude_json", return_value=(_NOT_AFFECTED_RESPONSE, {})):
        result, _ = analyze_impact(candidate, item, client)

    assert result.is_affected is False
    assert result.priority == "informativa"
    assert result.required_action is None


def test_analyze_impact_null_deadline():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    response = {**_AFFECTED_RESPONSE, "deadline": None}
    with patch("matching.impact_analyzer.call_claude_json", return_value=(response, {})):
        result, _ = analyze_impact(candidate, item, client)

    assert result.deadline is None


# ── Confidence clamping ───────────────────────────────────────────────────────

def test_confidence_clamped_above_one():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    response = {**_AFFECTED_RESPONSE, "confidence": 1.5}
    with patch("matching.impact_analyzer.call_claude_json", return_value=(response, {})):
        result, _ = analyze_impact(candidate, item, client)

    assert result.confidence == pytest.approx(1.0)


def test_confidence_clamped_below_zero():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    response = {**_AFFECTED_RESPONSE, "confidence": -0.5}
    with patch("matching.impact_analyzer.call_claude_json", return_value=(response, {})):
        result, _ = analyze_impact(candidate, item, client)

    assert result.confidence == pytest.approx(0.0)


# ── Text truncation ───────────────────────────────────────────────────────────

def test_long_full_text_is_truncated():
    client = _make_client()
    item = _make_item(full_text="z" * 20_000)
    candidate = _make_candidate(item, client)
    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_AFFECTED_RESPONSE, _MOCK_USAGE)

    with patch("matching.impact_analyzer.call_claude_json", side_effect=fake_claude_json):
        analyze_impact(candidate, item, client, max_text_chars=100)

    assert "[...texto truncado...]" in captured["user"]


def test_user_message_contains_client_and_regulatory_info():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)
    captured: dict = {}

    def fake_claude_json(system, user, **kwargs):
        captured["user"] = user
        return (_AFFECTED_RESPONSE, _MOCK_USAGE)

    with patch("matching.impact_analyzer.call_claude_json", side_effect=fake_claude_json):
        analyze_impact(candidate, item, client)

    assert "Restaurante La Tasca SL" in captured["user"]
    assert "salario mínimo interprofesional" in captured["user"]


# ── Validation error ──────────────────────────────────────────────────────────

def test_missing_is_affected_raises_validation_error():
    client = _make_client()
    item = _make_item()
    candidate = _make_candidate(item, client)

    bad_response = {"confidence": 0.9, "priority": "alta"}  # missing is_affected

    with patch("matching.impact_analyzer.call_claude_json", return_value=(bad_response, {})):
        with pytest.raises(ValidationError):
            analyze_impact(candidate, item, client)


# ── Schema-validated call (issue #11) ─────────────────────────────────────────

def test_analyzer_asks_client_to_validate_against_impact_schema():
    from matching.models import ImpactAnalysisResult

    client = _make_client()
    item = _make_item()
    with patch("matching.impact_analyzer.call_claude_json",
               return_value=(_AFFECTED_RESPONSE, _MOCK_USAGE)) as mock_call:
        analyze_impact(_make_candidate(item, client), item, client)

    assert mock_call.call_args.kwargs["schema"] is ImpactAnalysisResult
