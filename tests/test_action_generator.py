"""Tests for matching.action_generator (issue #10: confidence and priority)."""

import uuid

import pytest

from db.models import Client, Gestoria
from matching.action_generator import _MIN_CONFIDENCE, generate_match
from matching.models import ImpactAnalysisResult, MatchCandidate

_GESTORIA = Gestoria(
    id=uuid.uuid4(),
    name="Gestoría Test",
    contact_email="info@test.es",
    routing_rules={"default": "equipo@test.es", "by_priority": {"alta": "senior@test.es"}},
)
_CLIENT = Client(id=uuid.uuid4(), gestoria_id=_GESTORIA.id, cif="B1", name="Cliente")


def _candidate(score: float) -> MatchCandidate:
    return MatchCandidate(
        regulatory_item_id=uuid.uuid4(), client_id=_CLIENT.id, coarse_score=score
    )


def _analysis(**kwargs) -> ImpactAnalysisResult:
    base = dict(is_affected=True, confidence=0.9, priority="media",
                required_action="Revisar", impact_summary="Afecta.")
    base.update(kwargs)
    return ImpactAnalysisResult(**base)


def test_not_affected_returns_none():
    assert generate_match(_candidate(0.8), _analysis(is_affected=False), _GESTORIA, _CLIENT) is None


def test_low_confidence_affected_result_is_not_saved():
    """Bug: _MIN_CONFIDENCE was defined but never used."""
    # 0.3 * 0.3 + 0.7 * 0.05 = 0.125 < 0.3
    match = generate_match(_candidate(0.3), _analysis(confidence=0.05), _GESTORIA, _CLIENT)
    assert match is None


def test_confidence_at_threshold_is_kept():
    # 0.3 * 0.3 + 0.7 * 0.3 = 0.3
    match = generate_match(_candidate(0.3), _analysis(confidence=0.3), _GESTORIA, _CLIENT)
    assert match is not None
    assert match.match_confidence == pytest.approx(_MIN_CONFIDENCE)


def test_missing_priority_defaults_to_informativa():
    """Bug: an affected match could be saved with no priority at all."""
    match = generate_match(_candidate(0.8), _analysis(priority=None), _GESTORIA, _CLIENT)
    assert match.priority == "informativa"
    assert match.assigned_to == "equipo@test.es"


def test_priority_routing_still_applies():
    match = generate_match(_candidate(0.8), _analysis(priority="alta"), _GESTORIA, _CLIENT)
    assert match.assigned_to == "senior@test.es"
    assert match.status == "pendiente"
