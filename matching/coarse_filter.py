"""Sector/geographic/entity pre-filter."""
from ingestion.models import RegulatoryItem
from db.models import Client
from matching.models import MatchCandidate
from matching.cnae_lookup import get_all_labels

_THRESHOLD = 0.3

# ── Geographic normalization ────────────────────────────────────
# Maps common BOE variants to a canonical lowercase form so that
# "Comunidad de Madrid" from the BOE matches a client with comunidad="Madrid".

_GEO_ALIASES: dict[str, str] = {
    # Comunidades autónomas
    "comunidad de madrid": "madrid",
    "comunidad autónoma de madrid": "madrid",
    "comunitat valenciana": "comunidad valenciana",
    "comunitat valenciana / comunidad valenciana": "comunidad valenciana",
    "comunidad autónoma de andalucía": "andalucía",
    "comunidad autónoma de cataluña": "cataluña",
    "comunidad autónoma de galicia": "galicia",
    "comunidad autónoma del país vasco": "país vasco",
    "comunidad autónoma de aragón": "aragón",
    "comunidad autónoma de castilla y león": "castilla y león",
    "comunidad autónoma de castilla-la mancha": "castilla-la mancha",
    "comunidad autónoma de canarias": "canarias",
    "comunidad autónoma de extremadura": "extremadura",
    "comunidad autónoma de las illes balears": "illes balears",
    "comunidad autónoma de las islas baleares": "illes balears",
    "illes balears": "illes balears",
    "islas baleares": "illes balears",
    "comunidad autónoma de la región de murcia": "murcia",
    "región de murcia": "murcia",
    "comunidad foral de navarra": "navarra",
    "comunidad autónoma de navarra": "navarra",
    "comunidad autónoma de la rioja": "la rioja",
    "comunidad autónoma del principado de asturias": "asturias",
    "principado de asturias": "asturias",
    "comunidad autónoma de cantabria": "cantabria",
    "ciudad autónoma de ceuta": "ceuta",
    "ciudad autónoma de melilla": "melilla",
    # Provinces with common prefixes
    "provincia de barcelona": "barcelona",
    "provincia de madrid": "madrid",
    "provincia de valencia": "valencia",
    "provincia de sevilla": "sevilla",
    "provincia de málaga": "málaga",
    "provincia de alicante": "alicante",
}


def _normalize_geo(name: str) -> str:
    """Return canonical lowercase form of a geographic name."""
    lower = name.lower().strip()
    return _GEO_ALIASES.get(lower, lower)


def coarse_filter(
    regulatory_item: RegulatoryItem, clients: list[Client]
) -> list[MatchCandidate]:
    """
    Filter (regulatory_item, client) pairs by sector, geographic, entity-type,
    and convenio colectivo overlap.

    Scoring:
    - Sector (CNAE): +0.5
    - Geographic: +0.3 (regional) / +0.1 (nacional)
    - Entity type: +0.2
    - Convenio colectivo: +0.5

    Candidates must score >= 0.3 to proceed to fine-grained analysis.
    """
    assert regulatory_item.id is not None, "RegulatoryItem must have a DB id before matching"
    candidates: list[MatchCandidate] = []

    # Pre-normalize geographic scope once (keep originals for reason strings)
    reg_geos = regulatory_item.geographic_scope
    reg_geos_normalized = [_normalize_geo(g) for g in reg_geos]
    is_nacional = (
        not reg_geos_normalized
        or "nacional" in reg_geos_normalized
    )

    # Pre-lowercase convenios once
    reg_convenios = [c.lower() for c in regulatory_item.convenios_colectivos]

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
        if is_nacional:
            score += 0.1
            reasons.append("Geographic: nacional")
        else:
            client_geos = {
                _normalize_geo(v)
                for v in [client.provincia, client.comunidad]
                if v
            }
            matched_idx = next(
                (i for i, g in enumerate(reg_geos_normalized) if g in client_geos), None
            )
            if matched_idx is not None:
                score += 0.3
                reasons.append(f"Geographic: {reg_geos[matched_idx]}")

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

        # --- 4. Convenio colectivo match ---
        if reg_convenios and client.convenio_colectivo:
            client_convenio = client.convenio_colectivo.lower()
            matched_convenio = next(
                (c for c in reg_convenios if c in client_convenio or client_convenio in c),
                None,
            )
            if matched_convenio:
                score += 0.5
                reasons.append(f"Convenio: '{client.convenio_colectivo}' matches '{matched_convenio}'")

        # --- 5. Sector mismatch hard negative ---
        # If the regulation targets specific sectors but the client has no
        # CNAE overlap AND no convenio overlap, skip.  Universal regulations
        # (affected_sectors=[]) still pass through.
        has_sector_mismatch = (
            len(regulatory_item.affected_sectors) > 0
            and score < 0.5
        )

        # --- 6. Threshold ---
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
    