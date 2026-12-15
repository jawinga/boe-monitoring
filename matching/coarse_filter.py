"""Sector/geographic/entity pre-filter.

Cheap, deterministic step that decides which (regulatory item, client) pairs
are worth a paid Claude impact analysis. It should be generous enough not to
miss real matches, but strict on hard negatives (wrong sector, wrong region).
"""

import re
import unicodedata

from db.models import Client
from ingestion.models import RegulatoryItem
from matching.cnae_lookup import _normalize_code, get_all_labels, get_resolved_chain
from matching.models import MatchCandidate

_THRESHOLD = 0.3

# Descriptive sector tags shorter than this are ignored for label matching:
# a tag like "a" or "de" would be a substring of almost every CNAE label.
_MIN_TAG_LENGTH = 4


def _fold(text: str) -> str:
    """Lowercase, strip accents and collapse whitespace.

    'Andalucía' → 'andalucia', 'Autónomo' → 'autonomo'.
    """
    decomposed = unicodedata.normalize("NFKD", text)
    no_accents = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", no_accents).strip().lower()


# ── Geographic normalization ────────────────────────────────────
# Maps common BOE variants to a canonical form so that
# "Comunidad de Madrid" from the BOE matches a client with comunidad="Madrid".
# Keys and values are written naturally and folded (no accents) at import.

_GEO_ALIASES_RAW: dict[str, str] = {
    # Comunidades autónomas
    "comunidad de madrid": "madrid",
    "comunidad autónoma de madrid": "madrid",
    "comunitat valenciana": "comunidad valenciana",
    "comunitat valenciana / comunidad valenciana": "comunidad valenciana",
    "comunidad autónoma de andalucía": "andalucía",
    "junta de andalucía": "andalucía",
    "comunidad autónoma de cataluña": "cataluña",
    "catalunya": "cataluña",
    "comunidad autónoma de galicia": "galicia",
    "comunidad autónoma del país vasco": "país vasco",
    "euskadi": "país vasco",
    "comunidad autónoma de aragón": "aragón",
    "comunidad autónoma de castilla y león": "castilla y león",
    "comunidad autónoma de castilla-la mancha": "castilla-la mancha",
    "castilla la mancha": "castilla-la mancha",
    "comunidad autónoma de canarias": "canarias",
    "comunidad autónoma de extremadura": "extremadura",
    "comunidad autónoma de las illes balears": "illes balears",
    "comunidad autónoma de las islas baleares": "illes balears",
    "islas baleares": "illes balears",
    "baleares": "illes balears",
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
    # Provinces with prefixes or co-official names
    "provincia de barcelona": "barcelona",
    "provincia de madrid": "madrid",
    "provincia de valencia": "valencia",
    "provincia de sevilla": "sevilla",
    "provincia de málaga": "málaga",
    "provincia de alicante": "alicante",
    "alacant": "alicante",
    "valència": "valencia",
    "castelló": "castellón",
    "la coruña": "a coruña",
    "coruña": "a coruña",
    "gerona": "girona",
    "lérida": "lleida",
    "orense": "ourense",
    "guipúzcoa": "gipuzkoa",
    "vizcaya": "bizkaia",
    "álava": "araba/álava",
    "araba": "araba/álava",
}

# Province → comunidad autónoma (canonical names, as produced by _normalize_geo).
_PROVINCE_TO_CCAA_RAW: dict[str, str] = {
    "almería": "andalucía", "cádiz": "andalucía", "córdoba": "andalucía",
    "granada": "andalucía", "huelva": "andalucía", "jaén": "andalucía",
    "málaga": "andalucía", "sevilla": "andalucía",
    "huesca": "aragón", "teruel": "aragón", "zaragoza": "aragón",
    "asturias": "asturias",
    "illes balears": "illes balears",
    "las palmas": "canarias", "santa cruz de tenerife": "canarias",
    "cantabria": "cantabria",
    "ávila": "castilla y león", "burgos": "castilla y león", "león": "castilla y león",
    "palencia": "castilla y león", "salamanca": "castilla y león",
    "segovia": "castilla y león", "soria": "castilla y león",
    "valladolid": "castilla y león", "zamora": "castilla y león",
    "albacete": "castilla-la mancha", "ciudad real": "castilla-la mancha",
    "cuenca": "castilla-la mancha", "guadalajara": "castilla-la mancha",
    "toledo": "castilla-la mancha",
    "barcelona": "cataluña", "girona": "cataluña", "lleida": "cataluña",
    "tarragona": "cataluña",
    "alicante": "comunidad valenciana", "castellón": "comunidad valenciana",
    "valencia": "comunidad valenciana",
    "badajoz": "extremadura", "cáceres": "extremadura",
    "a coruña": "galicia", "lugo": "galicia", "ourense": "galicia",
    "pontevedra": "galicia",
    "madrid": "madrid",
    "murcia": "murcia",
    "navarra": "navarra",
    "araba/álava": "país vasco", "bizkaia": "país vasco", "gipuzkoa": "país vasco",
    "la rioja": "la rioja",
    "ceuta": "ceuta", "melilla": "melilla",
}

_GEO_ALIASES: dict[str, str] = {_fold(k): _fold(v) for k, v in _GEO_ALIASES_RAW.items()}
_PROVINCE_TO_CCAA: dict[str, str] = {
    _fold(k): _fold(v) for k, v in _PROVINCE_TO_CCAA_RAW.items()
}

# Scope values that mean "the whole country".
_NACIONAL = {"nacional", "estatal", "espana", "todo el territorio nacional", "todas"}


def _normalize_geo(name: str) -> str:
    """Return the canonical folded form of a geographic name."""
    folded = _fold(name)
    return _GEO_ALIASES.get(folded, folded)


def _client_geos(client: Client) -> set[str]:
    """Canonical places a client is located in, including its comunidad
    derived from its provincia when the comunidad field is empty."""
    geos: set[str] = set()
    if client.provincia:
        provincia = _normalize_geo(client.provincia)
        geos.add(provincia)
        if provincia in _PROVINCE_TO_CCAA:
            geos.add(_PROVINCE_TO_CCAA[provincia])
    if client.comunidad:
        geos.add(_normalize_geo(client.comunidad))
    return geos


# ── Entity types ────────────────────────────────────────────────

_ENTITY_ALIASES: dict[str, str] = {
    "autonomos": "autonomo",
    "trabajador autonomo": "autonomo",
    "trabajadores autonomos": "autonomo",
    "persona fisica": "autonomo",
    "personas fisicas": "autonomo",
    "empresario individual": "autonomo",
    "sociedad limitada": "sl",
    "sociedades limitadas": "sl",
    "sociedad de responsabilidad limitada": "sl",
    "slu": "sl",
    "sociedad anonima": "sa",
    "sociedades anonimas": "sa",
    "asociaciones": "asociacion",
    "cooperativas": "cooperativa",
    "fundaciones": "fundacion",
    "comunidades de bienes": "comunidad de bienes",
    "cb": "comunidad de bienes",
    "todos": "todas",
    "cualquiera": "todas",
}


def _normalize_entity(value: str) -> str:
    """'S.L.' → 'sl', 'Autónomos' → 'autonomo', 'Sociedad Anónima' → 'sa'."""
    folded = _fold(value).replace(".", "").strip()
    return _ENTITY_ALIASES.get(folded, folded)


# ── Sector matching ─────────────────────────────────────────────

_CODE_RE = re.compile(r"^\d{2}(\.?\d{1,2})?$")
_SECTION_RE = re.compile(r"^[A-U]$")


def _is_cnae_code(sector: str) -> bool:
    s = sector.strip()
    return bool(_CODE_RE.match(s) or _SECTION_RE.match(s))


def _code_matches(sector_code: str, client_code: str) -> bool:
    """True if the regulation's CNAE code and the client's code overlap in the
    hierarchy: same code, regulation broader than client, or client broader
    than regulation."""
    client_chain = get_resolved_chain(client_code)
    if not client_chain:
        return False
    normalized_sector = _normalize_code(sector_code)
    if normalized_sector in client_chain:
        return True  # regulation targets the client's code or an ancestor
    sector_chain = get_resolved_chain(sector_code)
    return client_chain[0] in sector_chain  # client code is an ancestor of the sector


def _sector_match(sector: str, client_code: str) -> str | None:
    """Return a human-readable reason if the sector matches the client code."""
    if _is_cnae_code(sector):
        if _code_matches(sector.strip(), client_code):
            return f"Sector: CNAE {client_code} matches code '{sector}'"
        return None

    tag = _fold(sector)
    if len(tag) < _MIN_TAG_LENGTH:
        return None
    for label in get_all_labels(client_code):
        if tag in _fold(label):
            return f"Sector: CNAE {client_code} '{label}' matches '{sector}'"
    return None


# ── Main filter ─────────────────────────────────────────────────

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

    Hard negatives (excluded whatever the score):
    - The item is marked relevant_for_businesses=False (no candidates at all).
    - The regulation names specific sectors, and neither the client's CNAE
      codes nor its convenio match any of them.
    - The regulation is regional, the client's location is known, and the
      client is outside that territory.

    Remaining candidates must score >= 0.3 to proceed to fine-grained analysis.
    """
    assert regulatory_item.id is not None, "RegulatoryItem must have a DB id before matching"
    candidates: list[MatchCandidate] = []

    # Items Claude marked as having no general effect on businesses (an
    # individual grant, one company's authorisation...) never reach clients.
    if not regulatory_item.relevant_for_businesses:
        return candidates

    # Pre-normalize geographic scope once (keep originals for reason strings)
    reg_geos = regulatory_item.geographic_scope
    reg_geos_normalized = [_normalize_geo(g) for g in reg_geos]
    is_nacional = not reg_geos_normalized or any(g in _NACIONAL for g in reg_geos_normalized)

    reg_entities = {_normalize_entity(e) for e in regulatory_item.affected_entity_types}
    all_entities = not reg_entities or "todas" in reg_entities

    # Pre-fold convenios once; drop ones too short to compare safely
    reg_convenios = [
        c for c in (_fold(x) for x in regulatory_item.convenios_colectivos)
        if len(c) >= _MIN_TAG_LENGTH
    ]

    for client in clients:
        if client.id is None:
            continue

        score = 0.0
        reasons: list[str] = []

        # --- 1. Sector match (CNAE hierarchy) ---
        sector_matched = False
        for code in client.cnae_codes:
            for sector in regulatory_item.affected_sectors:
                reason = _sector_match(sector, code)
                if reason:
                    sector_matched = True
                    reasons.append(reason)
                    break  # one match per code is enough
            if sector_matched:
                break  # no need to check more codes once sector matched
        if sector_matched:
            score += 0.5

        # --- 2. Geographic match ---
        geo_excluded = False
        if is_nacional:
            score += 0.1
            reasons.append("Geographic: nacional")
        else:
            client_geos = _client_geos(client)
            matched_idx = next(
                (i for i, g in enumerate(reg_geos_normalized) if g in client_geos), None
            )
            if matched_idx is not None:
                score += 0.3
                reasons.append(f"Geographic: {reg_geos[matched_idx]}")
            elif client_geos:
                geo_excluded = True  # regional rule, client is elsewhere
            else:
                reasons.append("Geographic: client location unknown")

        # --- 3. Entity type match ---
        if all_entities:
            score += 0.2
            reasons.append("Entity type: todas")
        elif client.entity_type and _normalize_entity(client.entity_type) in reg_entities:
            score += 0.2
            reasons.append(f"Entity type: {client.entity_type}")

        # --- 4. Convenio colectivo match ---
        convenio_matched = False
        if reg_convenios and client.convenio_colectivo:
            client_convenio = _fold(client.convenio_colectivo)
            matched_convenio = next(
                (c for c in reg_convenios if c in client_convenio or client_convenio in c),
                None,
            ) if len(client_convenio) >= _MIN_TAG_LENGTH else None
            if matched_convenio:
                convenio_matched = True
                score += 0.5
                reasons.append(
                    f"Convenio: '{client.convenio_colectivo}' matches '{matched_convenio}'"
                )

        # --- 5. Hard negatives ---
        # Sector-specific regulation, but no CNAE and no convenio overlap.
        # Universal regulations (affected_sectors=[]) still pass through.
        has_sector_mismatch = (
            len(regulatory_item.affected_sectors) > 0
            and not sector_matched
            and not convenio_matched
        )

        # --- 6. Threshold ---
        if score >= _THRESHOLD and not has_sector_mismatch and not geo_excluded:
            candidates.append(
                MatchCandidate(
                    regulatory_item_id=regulatory_item.id,
                    client_id=client.id,
                    coarse_score=round(min(score, 1.0), 2),
                    overlap_reasons=reasons,
                )
            )

    return candidates
