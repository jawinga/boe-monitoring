"""Generate Match and ActionItem objects from impact analysis results."""

import structlog

from db.models import Client, Gestoria
from ingestion.models import RegulatoryItem
from matching.models import (
    ActionItem,
    ImpactAnalysisResult,
    Match,
    MatchCandidate,
)

logger = structlog.get_logger(__name__)

_MIN_CONFIDENCE = 0.3


def _compute_final_confidence(coarse_score: float, claude_confidence: float) -> float:
    """Weighted combination: 30% coarse filter + 70% Claude's judgment."""
    return round(coarse_score * 0.3 + claude_confidence * 0.7, 3)


def _resolve_assignee(
    gestoria: Gestoria,
    priority: str,
    client: Client,
) -> str | None:
    """
    Map routing_rules from the Gestoria to a team member.

    Expected routing_rules schema:
    {
      "default": "admin@gestoria.com",
      "by_priority": {"alta": "senior@gestoria.com"},
      "by_entity_type": {"autonomo": "autonomos@gestoria.com"},
      "by_cnae_prefix": {"86": "health@gestoria.com"}
    }
    """
    rules = gestoria.routing_rules
    if not rules:
        return None

    # Priority-based routing (most specific for urgent items)
    by_priority = rules.get("by_priority", {})
    if priority in by_priority:
        return by_priority[priority]

    # Entity-type routing
    by_entity = rules.get("by_entity_type", {})
    if client.entity_type:
        for key, assignee in by_entity.items():
            if key.lower() == client.entity_type.lower():
                return assignee

    # CNAE prefix routing
    by_cnae = rules.get("by_cnae_prefix", {})
    for code in client.cnae_codes:
        for prefix, assignee in by_cnae.items():
            if code.startswith(prefix):
                return assignee

    return rules.get("default")


def generate_match(
    candidate: MatchCandidate,
    analysis: ImpactAnalysisResult,
    gestoria: Gestoria,
    client: Client,
) -> Match | None:
    """
    Create a Match from the impact analysis result.

    Returns None when Claude says the client is not affected, or when the
    combined confidence is below _MIN_CONFIDENCE (too uncertain to put on
    the team's to-do list).
    """
    if not analysis.is_affected:
        return None

    final_confidence = _compute_final_confidence(
        candidate.coarse_score, analysis.confidence
    )
    if final_confidence < _MIN_CONFIDENCE:
        logger.info(
            "match_below_min_confidence",
            regulatory_item_id=str(candidate.regulatory_item_id),
            client_id=str(candidate.client_id),
            confidence=final_confidence,
            min_confidence=_MIN_CONFIDENCE,
        )
        return None

    # An "affected" result must always carry a priority so it can be routed
    # and sorted; the least urgent level is the safe default.
    priority = analysis.priority or "informativa"
    assigned_to = _resolve_assignee(gestoria, priority, client)

    return Match(
        regulatory_item_id=candidate.regulatory_item_id,
        client_id=candidate.client_id,
        gestoria_id=gestoria.id,
        match_confidence=final_confidence,
        impact_summary=analysis.impact_summary,
        required_action=analysis.required_action,
        deadline=analysis.deadline,
        priority=priority,
        assigned_to=assigned_to,
        status="pendiente",
    )


def generate_action_item(
    match: Match,
    client: Client,
    regulatory_item: RegulatoryItem,
) -> ActionItem | None:
    """
    Create an ActionItem from a Match. Returns None if no action is required.
    """
    if match.status == "descartada" or not match.required_action:
        return None

    return ActionItem(
        match_id=match.id,
        client_id=match.client_id,
        client_name=client.name,
        client_cif=client.cif,
        regulatory_title=regulatory_item.title,
        impact_summary=match.impact_summary,
        required_action=match.required_action,
        deadline=match.deadline,
        priority=match.priority,
        assigned_to=match.assigned_to,
    )


def process_analysis_result(
    candidate: MatchCandidate,
    analysis: ImpactAnalysisResult,
    regulatory_item: RegulatoryItem,
    client: Client,
    gestoria: Gestoria,
) -> tuple[Match | None, ActionItem | None]:
    """
    Top-level entry point: produce Match + ActionItem from a single analysis result.
    """
    match = generate_match(candidate, analysis, gestoria, client)
    if match is None:
        logger.info(
            "candidate_discarded",
            regulatory_item_id=str(candidate.regulatory_item_id),
            client_id=str(candidate.client_id),
            reason="not_affected_or_low_confidence",
        )
        return None, None

    action_item = generate_action_item(match, client, regulatory_item)

    logger.info(
        "match_generated",
        regulatory_item_id=str(candidate.regulatory_item_id),
        client_id=str(candidate.client_id),
        status=match.status,
        priority=match.priority,
        confidence=match.match_confidence,
        has_action=action_item is not None,
    )

    return match, action_item
