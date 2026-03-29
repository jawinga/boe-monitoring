"""Sector/geographic/entity pre-filter."""
from ingestion.models import RegulatoryItem
from db.models import Client
from matching.models import MatchCandidate
from matching.cnae_lookup import get_all_labels

_THRESHOLD = 0.3


def coarse_filter(
    regulatory_item: RegulatoryItem, clients: list[Client]
) -> list[MatchCandidate]:
    """
    Filter (regulatory_item, client) pairs by sector, geographic, and entity-type overlap.

    Scoring:
    - Sector (CNAE): +0.5
    - Geographic: +0.3
    - Entity type: +0.2

    Candidates must score >= 0.3 to proceed to fine-grained analysis.
    """
    assert regulatory_item.id is not None, "RegulatoryItem must have a DB id before matching"
    candidates: list[MatchCandidate] = []

    for client in clients:
        if client.id is None:
            continue

        score = 0.0
        reasons: list[str] = []

        # --- 1. Sector match (CNAE hierarchy) ---
        for code in client.cnae_codes:
            labels = get_all_labels(code)
            for sector in regulatory_item.affected_sectors:
                matched_label = next(
                    (lbl for lbl in labels if sector.lower() in lbl.lower()), None
                )
                if matched_label:
                    score += 0.5
                    reasons.append(
                        f"Sector: CNAE {code} '{matched_label}' matches '{sector}'"
                    )
                    break  # one match per code is enough
            if score >= 0.5:
                break  # no need to check more codes once sector matched

        # --- 2. Geographic match ---
        # Nacional is weak signal (95%+ of BOE items) → +0.1
        # Regional match is strong signal → +0.3
        geo_scope = regulatory_item.geographic_scope
        if not geo_scope or "nacional" in [g.lower() for g in geo_scope]:
            score += 0.1
            reasons.append("Geographic: nacional")
        else:
            client_geos = {
                v.lower()
                for v in [client.provincia, client.comunidad]
                if v
            }
            matched_geo = next(
                (g for g in geo_scope if g.lower() in client_geos), None
            )
            if matched_geo:
                score += 0.3
                reasons.append(f"Geographic: {matched_geo}")

        # --- 3. Entity type match ---
        entity_types = regulatory_item.affected_entity_types
        if not entity_types or "todas" in [e.lower() for e in entity_types]:
            score += 0.2
            reasons.append("Entity type: todas")
        elif client.entity_type and client.entity_type.lower() in [
            e.lower() for e in entity_types
        ]:
            score += 0.2
            reasons.append(f"Entity type: {client.entity_type}")

        # --- 4. Sector mismatch hard negative ---
        # If the regulation targets specific sectors but the client has no
        # CNAE overlap, skip — regardless of geo/entity score.  Universal
        # regulations (affected_sectors=[]) still pass through.
        has_sector_mismatch = (
            len(regulatory_item.affected_sectors) > 0 and score < 0.5
        )

        # --- 5. Threshold ---
        if score >= _THRESHOLD and not has_sector_mismatch:
            candidates.append(
                MatchCandidate(
                    regulatory_item_id=regulatory_item.id,
                    client_id=client.id,
                    coarse_score=round(min(score, 1.0), 2),
                    overlap_reasons=reasons,
                )
            )

    return candidates       
    