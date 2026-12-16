"""Deterministic ayudas filter: which clients can apply to which BDNS call.

No LLM. Modelled on matching/coarse_filter.py and reusing its normalisation
helpers (accent folding, geography aliases, CNAE hierarchy).

Hard negatives (the pair is dropped, whatever the score):
- the call is closed (deadline passed or no deadline at all);
- the call lists sectors and none overlaps the client's CNAE codes;
- the call is territorial and the client's location is known and outside it;
- the call lists beneficiary types and the client's type/size is not among them.

Missing client data never excludes: it is reported in failed_requirements so
the gestoría knows what to verify before ringing the client.

The BDNS `abierto` flag is deliberately ignored: on a live sample it was false
for a call whose application window was still open. Dates are authoritative.
"""

import re
from datetime import date
from decimal import Decimal

from db.models import Client
from ingestion.models import Convocatoria
from matching.coarse_filter import (
    _NACIONAL,
    _PROVINCE_TO_CCAA,
    _client_geos,
    _code_matches,
    _fold,
    _normalize_geo,
)
from matching.models import AidMatch

_THRESHOLD = 0.3
_GRAN_EMPRESA_EMPLOYEES = 250

_KNOWN_PLACES: set[str] = set(_PROVINCE_TO_CCAA) | set(_PROVINCE_TO_CCAA.values())

# "ES30 - COMUNIDAD DE MADRID" / "ES - ESPAÑA " → place name
_REGION_PREFIX_RE = re.compile(r"^[A-Za-z]{2}\d{0,3}\s*-\s*")

# Client entity types that are not companies.
_NONPROFIT = {"asociacion", "fundacion"}
_PERSONA_FISICA = {"autonomo"}


def format_amount(amount: Decimal | None) -> str:
    """'150.000.000 €' (Spanish thousands separator) or a neutral fallback.
    Never estimates: a missing presupuestoTotal is reported as not indicated."""
    if amount is None:
        return "Importe no indicado"
    whole = f"{amount:,.0f}".replace(",", ".")
    return f"{whole} €"


def _region_place(region: str) -> str:
    return _normalize_geo(_REGION_PREFIX_RE.sub("", region.strip()))


def _territory(conv: Convocatoria, client: Client) -> tuple[str | None, str | None, bool]:
    """Returns (reason, failed_requirement, excluded)."""
    places = [_region_place(r) for r in conv.regiones]
    if not places or any(p in _NACIONAL or p == "espana" for p in places):
        return "Territorio: ámbito nacional", None, False

    known = [p for p in places if p in _KNOWN_PLACES]
    if not known:
        # NUTS macro-regions or unknown labels: cannot decide, do not exclude.
        return None, "Territorio de la convocatoria no reconocido: verificar", False

    client_geos = _client_geos(client)
    if not client_geos:
        return None, "Ubicación del cliente desconocida: verificar territorio", False
    matched = next((p for p in known if p in client_geos), None)
    if matched:
        return f"Territorio: {matched}", None, False
    return None, None, True


def _client_beneficiary_labels(client: Client) -> list[str] | None:
    """Folded BDNS beneficiary fragments the client could fall under, or None
    if the client's type is unknown."""
    entity = _fold(client.entity_type or "").replace(".", "")
    if not entity:
        return None
    if entity in _NONPROFIT:
        return ["sin animo de lucro"]
    size = _fold(str(client.metadata.get("tamano_pyme", "")))
    is_large = size in {"grande", "gran empresa"} or (
        not size and client.num_employees >= _GRAN_EMPRESA_EMPLOYEES
    )
    labels = ["gran empresa"] if is_large else ["pyme"]
    if entity in _PERSONA_FISICA:
        labels.append("personas fisicas que desarrollan")
    return labels


def _beneficiary(conv: Convocatoria, client: Client) -> tuple[str | None, str | None, bool]:
    if not conv.tipos_beneficiarios:
        return None, None, False
    labels = _client_beneficiary_labels(client)
    if labels is None:
        return None, "Tipo de entidad del cliente desconocido: verificar beneficiarios", False
    folded = [_fold(t) for t in conv.tipos_beneficiarios]
    for label in labels:
        hit = next((t for t, f in zip(conv.tipos_beneficiarios, folded) if label in f), None)
        if hit:
            return f"Beneficiario: {hit.lower()}", None, False
    return None, None, True


def _sector(conv: Convocatoria, client: Client) -> tuple[str | None, str | None, bool]:
    codes = [str(s.get("codigo", "")).strip() for s in conv.sectores if s.get("codigo")]
    if not codes:
        return "Sector: sin restricción sectorial", None, False
    if not client.cnae_codes:
        return None, "Cliente sin CNAE: verificar sector", False
    for client_code in client.cnae_codes:
        for code in codes:
            if _code_matches(code, client_code):
                return f"Sector: CNAE {client_code} encaja con {code}", None, False
    return None, None, True


def ayudas_filter(
    conv: Convocatoria, clients: list[Client], today: date | None = None
) -> list[tuple[Client, AidMatch]]:
    """Match one convocatoria against clients. Returns (client, AidMatch) pairs."""
    today = today or date.today()
    deadline = conv.effective_deadline
    if deadline is None or deadline < today:
        return []  # closed, or no usable deadline (nominative / direct award)
    if conv.fecha_fin_solicitud is None and conv.fecha_fin_calculada is None:
        return []

    out: list[tuple[Client, AidMatch]] = []
    for client in clients:
        if client.id is None:
            continue

        reasons: list[str] = []
        failed: list[str] = []
        score = 0.0

        reason, fail, excluded = _sector(conv, client)
        if excluded:
            continue
        if reason:
            reasons.append(reason)
            score += 0.4 if conv.sectores else 0.1
        if fail:
            failed.append(fail)

        reason, fail, excluded = _territory(conv, client)
        if excluded:
            continue
        if reason:
            reasons.append(reason)
            score += 0.1 if "nacional" in reason else 0.3
        if fail:
            failed.append(fail)

        reason, fail, excluded = _beneficiary(conv, client)
        if excluded:
            continue
        if reason:
            reasons.append(reason)
            score += 0.3
        if fail:
            failed.append(fail)

        if conv.fecha_inicio_solicitud and conv.fecha_inicio_solicitud > today:
            failed.append(
                f"Solicitudes desde el {conv.fecha_inicio_solicitud.strftime('%d/%m/%Y')}"
            )

        if score < _THRESHOLD or not reasons:
            continue

        out.append((
            client,
            AidMatch(
                convocatoria_id=conv.codigo_bdns,
                client_id=client.id,
                gestoria_id=client.gestoria_id,
                fit_score=round(min(score, 1.0), 2),
                fit_reasons=reasons,
                failed_requirements=failed,
                amount_display=format_amount(conv.presupuesto_total),
                deadline=deadline,
                deadline_verify=conv.deadline_needs_verification,
            ),
        ))
    return out
