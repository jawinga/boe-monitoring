"""Deterministic ayudas filter: which clients can apply to which BDNS call.

No LLM. Modelled on matching/coarse_filter.py and reusing its normalisation
helpers (accent folding, geography aliases, CNAE hierarchy).

Hard negatives (the pair is dropped, whatever the score):
- the call is closed (deadline passed or no deadline at all);
- the call lists sectors and none overlaps the client's CNAE codes;
- the call is territorial and the client's location is known and outside it;
- the call lists beneficiary types and the client's type/size is not among them.

Missing client data never excludes and is never "cumple": it becomes a
`desconocido` RequirementCheck (with needs_client_field) and is also listed in
failed_requirements so the gestoría knows what to verify before ringing the client.

Confidence model (docs/ayudas-contract.md): every (call, client) pair gets a
list of RequirementCheck and a tier:
- descartada: any check is no_cumple (dropped unless include_discarded=True);
- compatible: every check is cumple AND requirements are present and complete
  AND the deadline is not a computed one;
- por_verificar: everything else. Without complete requirements it can never
  be compatible.
Numeric thresholds are compared strictly: a client value exactly on the limit is
`desconocido` (we cannot tell if the bases mean inclusive or exclusive).

The BDNS `abierto` flag is deliberately ignored: on a live sample it was false
for a call whose application window was still open. Dates are authoritative.
"""

import re
from datetime import date, timedelta
from decimal import Decimal

from db.models import Client
from ingestion.aid_requirements import is_percentage_cap
from ingestion.models import Convocatoria
from matching.coarse_filter import (
    _NACIONAL,
    _PROVINCE_TO_CCAA,
    _client_geos,
    _code_matches,
    _fold,
    _normalize_geo,
)
from matching.models import (
    AidMatch,
    AidTier,
    CallRequirements,
    CheckStatus,
    ExtractedRequirement,
    RequirementCheck,
    VerifierVerdict,
)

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


def _chk(key: str, kind: str, label: str, status: CheckStatus, *, source: str = "bdns",
         needs: str | None = None, value: str | None = None,
         quote: str | None = None) -> RequirementCheck:
    return RequirementCheck(
        key=key, kind=kind, label=label, status=status, source=source,  # type: ignore[arg-type]
        needs_client_field=needs, client_value=value, evidence_quote=quote,
    )


def _territory(conv: Convocatoria, client: Client) -> RequirementCheck:
    places = [_region_place(r) for r in conv.regiones]
    if not places:
        # An empty BDNS region list is missing data, not "nationwide": regional limits may sit in the bases.
        return _chk("territorio", "territorio",
                    "Territorio: la convocatoria no lista regiones; verificar en las bases", "desconocido")
    if any(p in _NACIONAL or p == "espana" for p in places):
        return _chk("territorio", "territorio", "Territorio: ámbito nacional", "cumple")

    known = [p for p in places if p in _KNOWN_PLACES]
    if not known:
        # NUTS macro-regions or unknown labels: cannot decide, do not exclude.
        return _chk("territorio", "territorio",
                    "Territorio de la convocatoria no reconocido: verificar", "desconocido")

    client_geos = _client_geos(client)
    if not client_geos:
        return _chk("territorio", "territorio",
                    "Ubicación del cliente desconocida: verificar territorio", "desconocido",
                    needs="provincia")
    matched = next((p for p in known if p in client_geos), None)
    if matched:
        return _chk("territorio", "territorio", f"Territorio: {matched}", "cumple")
    return _chk("territorio", "territorio",
                "Territorio: el cliente está fuera del ámbito de la convocatoria", "no_cumple")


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


def _beneficiary(conv: Convocatoria, client: Client) -> RequirementCheck:
    if not conv.tipos_beneficiarios:
        # An empty BDNS beneficiary list is missing data, not "open to everyone".
        return _chk("beneficiario", "beneficiario",
                    "Beneficiario: la convocatoria no lista tipos de beneficiario; verificar en las bases",
                    "desconocido")
    labels = _client_beneficiary_labels(client)
    if labels is None:
        return _chk("beneficiario", "beneficiario",
                    "Tipo de entidad del cliente desconocido: verificar beneficiarios",
                    "desconocido", needs="entity_type")
    folded = [_fold(t) for t in conv.tipos_beneficiarios]
    for label in labels:
        hit = next((t for t, f in zip(conv.tipos_beneficiarios, folded) if label in f), None)
        if hit:
            return _chk("beneficiario", "beneficiario", f"Beneficiario: {hit.lower()}", "cumple")
    return _chk("beneficiario", "beneficiario",
                "Beneficiario: el tipo o tamaño del cliente no figura entre los beneficiarios",
                "no_cumple")


def _sector(conv: Convocatoria, client: Client) -> RequirementCheck:
    codes = [str(s.get("codigo", "")).strip() for s in conv.sectores if s.get("codigo")]
    if not codes:
        # An empty BDNS sector list is missing data, not "no restriction": exclusions often hide in the text.
        return _chk("sector", "sector", "Sector: la convocatoria no lista sectores; verificar en las bases",
                    "desconocido")
    if not client.cnae_codes:
        return _chk("sector", "sector", "Cliente sin CNAE: verificar sector", "desconocido",
                    needs="cnae_codes")
    for client_code in client.cnae_codes:
        for code in codes:
            if _code_matches(code, client_code):
                return _chk("sector", "sector",
                            f"Sector: CNAE {client_code} encaja con {code}", "cumple")
    return _chk("sector", "sector", "Sector: ningún CNAE del cliente encaja", "no_cumple")


def _plazo_checks(conv: Convocatoria, today: date) -> list[RequirementCheck]:
    out: list[RequirementCheck] = []
    deadline = conv.effective_deadline
    if deadline is None or deadline < today:
        out.append(_chk("plazo", "plazo", "Plazo de solicitud cerrado", "no_cumple"))
        return out
    if conv.deadline_needs_verification:
        out.append(_chk("plazo_fin", "plazo",
                        "Fecha límite calculada a partir del extracto: verificar", "desconocido",
                        source="bases"))
    else:
        out.append(_chk("plazo_fin", "plazo", "Plazo de solicitud abierto", "cumple"))
    if conv.fecha_inicio_solicitud and conv.fecha_inicio_solicitud > today:
        out.append(_chk(
            "plazo_inicio", "plazo",
            f"Solicitudes desde el {conv.fecha_inicio_solicitud.strftime('%d/%m/%Y')}",
            "desconocido",
        ))
    return out


# --- requirement-derived checks -------------------------------------------------

_SIZE_ORDER = ["micro", "pequena", "mediana", "grande"]


def _num(v: object) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    try:
        return float(v)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def _bool(v: object) -> bool | None:
    if isinstance(v, bool):
        return v
    if isinstance(v, str) and v.strip().lower() in {"true", "false"}:
        return v.strip().lower() == "true"
    return None


def _compare(value: float, lo: float | None, hi: float | None) -> CheckStatus:
    """Strict comparison: exactly on a limit is `desconocido` (inclusive or not?)."""
    if lo is None and hi is None:
        return "desconocido"
    status: CheckStatus = "cumple"
    for limit, sign in ((lo, 1), (hi, -1)):
        if limit is None:
            continue
        diff = (value - limit) * sign
        if diff < 0:
            return "no_cumple"
        if diff == 0:
            status = "desconocido"
    return status


def _add_years(d: date, years: float) -> date:
    whole = int(years)
    if whole == years:
        try:
            return d.replace(year=d.year + whole)
        except ValueError:  # 29 Feb
            return d.replace(year=d.year + whole, day=28)
    return d + timedelta(days=round(years * 365.2425))


def _fmt_eur(v: float) -> str:
    return format_amount(Decimal(str(v)))


def _requirement_check(
    r: ExtractedRequirement, client: Client, today: date, reqs: CallRequirements,
    deadline: date | None = None,
) -> RequirementCheck:
    md = client.metadata or {}
    kw = dict(source="bases", quote=r.quote)

    def mk(status: CheckStatus, needs: str | None = None, value: str | None = None):
        return _chk(r.key, r.kind, r.label, status, needs=needs, value=value, **kw)

    needs_field = r.needs_client_field
    unit = _fold(r.unit or "")

    if r.kind == "facturacion":
        field = needs_field or "facturacion_anual"
        v = _num(md.get(field))
        if v is None:
            return mk("desconocido", needs=field)
        if unit not in ("", "eur", "euros"):
            return mk("desconocido", value=_fmt_eur(v))
        return mk(_compare(v, r.min_value, r.max_value), value=_fmt_eur(v))

    if r.kind == "antiguedad":
        field = needs_field or "fecha_constitucion"
        raw = md.get(field)
        try:
            fc = date.fromisoformat(str(raw)[:10]) if raw else None
        except ValueError:
            fc = None
        if fc is None:
            return mk("desconocido", needs=field)
        shown = fc.strftime("%d/%m/%Y")
        if r.min_value is None and r.max_value is None or unit not in ("", "ano", "anos", "year", "years"):
            return mk("desconocido", value=shown)
        status: CheckStatus = "cumple"
        if r.min_value is not None:  # at least N years old
            t = _add_years(fc, r.min_value)
            if today < t:
                return mk("no_cumple", value=shown)
            if today == t:
                status = "desconocido"
        if r.max_value is not None:  # at most N years old
            # Bases usually measure age at the END of the application window, so a
            # client who is young today may be too old by then: use the later date.
            ref = max(today, deadline) if deadline else today
            t = _add_years(fc, r.max_value)
            if ref > t:
                return mk("no_cumple", value=shown)
            if ref == t:
                status = "desconocido"
        return mk(status, value=shown)

    if r.kind == "tamano":
        size = _fold(str(md.get("tamano_pyme", "")))
        if unit in ("empleado", "empleados", "trabajadores") and (
            r.min_value is not None or r.max_value is not None
        ):
            n = client.num_employees
            if n is None or (n == 0 and not md.get("tamano_pyme")):
                return mk("desconocido", needs="num_employees")
            return mk(_compare(float(n), r.min_value, r.max_value), value=f"{n} empleados")
        if size not in _SIZE_ORDER:
            return mk("desconocido", needs="tamano_pyme")
        return mk("desconocido", value=size)  # which sizes qualify is not machine-readable

    if r.kind == "deudas_aeat_ss":
        field = needs_field or "al_corriente_aeat_ss"
        b = _bool(md.get(field))
        if b is None:
            return mk("desconocido", needs=field)
        return mk("cumple" if b else "no_cumple", value="al corriente" if b else "con deudas")

    if r.kind == "de_minimis":
        field = needs_field or "de_minimis_usado_eur"
        used = _num(md.get(field))
        if used is None:
            return mk("desconocido", needs=field)
        cap = r.max_value if r.max_value is not None else _DE_MINIMIS_CAP_EUR
        if used >= cap:
            return mk("no_cumple", value=_fmt_eur(used))
        if reqs.max_per_beneficiary_eur is not None and reqs.max_per_beneficiary_quote:
            if used + reqs.max_per_beneficiary_eur < cap:
                return mk("cumple", value=_fmt_eur(used))
        return mk("desconocido", value=_fmt_eur(used))  # remaining room depends on the aid amount

    # inversion_minima, proyecto_financiable, otro: depend on the project; a human decides.
    return mk("desconocido", needs=needs_field)


_DE_MINIMIS_CAP_EUR = 300_000.0


def _general_debt_check(client: Client, requirements: CallRequirements | None) -> list[RequirementCheck]:
    """Art. 13.2.e of the Ley General de Subvenciones: every beneficiary must be up to date
    with AEAT and Seguridad Social, even when the extract does not say so."""
    if requirements is not None and any(r.kind == "deudas_aeat_ss" for r in requirements.requirements):
        return []  # the call states it explicitly; already checked
    b = _bool((client.metadata or {}).get("al_corriente_aeat_ss"))
    if b is None:
        return [_chk("deudas_lgs", "deudas_aeat_ss",
                     "Al corriente con AEAT y Seguridad Social (exigido por la Ley General de Subvenciones)",
                     "desconocido", source="perfil", needs="al_corriente_aeat_ss")]
    return [_chk("deudas_lgs", "deudas_aeat_ss",
                 "Al corriente con AEAT y Seguridad Social (exigido por la Ley General de Subvenciones)",
                 "cumple" if b else "no_cumple", source="perfil",
                 value="al corriente" if b else "con deudas")]

_TIER_RANK: dict[str, int] = {"compatible": 0, "por_verificar": 1, "descartada": 2}


def _tier(checks: list[RequirementCheck], requirements: CallRequirements | None,
          deadline_verify: bool) -> AidTier:
    if any(c.status == "no_cumple" for c in checks):
        return "descartada"
    if (
        all(c.status == "cumple" for c in checks)
        and requirements is not None
        and requirements.complete
        and not deadline_verify
    ):
        return "compatible"
    return "por_verificar"


def ayudas_filter(
    conv: Convocatoria,
    clients: list[Client],
    today: date | None = None,
    requirements: CallRequirements | None = None,
    include_discarded: bool = False,
) -> list[tuple[Client, AidMatch]]:
    """Match one convocatoria against clients. Returns (client, AidMatch) pairs
    for tiers compatible and por_verificar (descartada only if include_discarded)."""
    today = today or date.today()
    deadline = conv.effective_deadline
    if deadline is None:
        return []  # no usable deadline (nominative / direct award): no AidMatch possible
    if deadline < today and not include_discarded:
        return []  # closed

    presupuesto = (
        format_amount(conv.presupuesto_total) if conv.presupuesto_total is not None else None
    )
    max_display = max_quote = None
    if (
        requirements is not None
        and requirements.max_per_beneficiary_eur is not None
        and requirements.max_per_beneficiary_quote
        and not is_percentage_cap(requirements.max_per_beneficiary_quote)
    ):
        max_display = _fmt_eur(requirements.max_per_beneficiary_eur)
        max_quote = requirements.max_per_beneficiary_quote

    out: list[tuple[Client, AidMatch]] = []
    for client in clients:
        if client.id is None:
            continue

        base = [_sector(conv, client), _territory(conv, client), _beneficiary(conv, client)]
        checks = base + _plazo_checks(conv, today)
        if requirements is not None:
            checks += [
                _requirement_check(r, client, today, requirements, deadline)
                for r in requirements.requirements
            ]
            # Exclusions quoted from the bases cannot be evaluated by code: a human confirms.
            checks += [
                _chk(f"exclusion_{i + 1}", "otro",
                     "Confirmar que no le afecta esta exclusión de las bases",
                     "desconocido", source="bases", quote=q)
                for i, q in enumerate(requirements.exclusions)
            ]
        checks += _general_debt_check(client, requirements)

        score = 0.0
        sector, territory, benef = base
        if sector.status == "cumple":
            score += 0.4
        elif not conv.sectores:
            score += 0.1  # ranking only: the sector check itself stays "desconocido"
        if territory.status == "cumple":
            score += 0.1 if "nacional" in territory.label else 0.3
        if benef.status == "cumple" and conv.tipos_beneficiarios:
            score += 0.3

        tier = _tier(checks, requirements, conv.deadline_needs_verification)
        if tier == "descartada":
            if not include_discarded:
                continue
        elif score < _THRESHOLD:
            continue

        out.append((
            client,
            AidMatch(
                convocatoria_id=conv.codigo_bdns,
                client_id=client.id,
                gestoria_id=client.gestoria_id,
                fit_score=round(min(score, 1.0), 2),
                fit_reasons=[c.label for c in checks if c.status == "cumple"],
                failed_requirements=[c.label for c in checks if c.status != "cumple"],
                amount_display=format_amount(conv.presupuesto_total),
                deadline=deadline,
                deadline_verify=conv.deadline_needs_verification,
                tier=tier,
                checks=checks,
                presupuesto_total_display=presupuesto,
                max_per_beneficiary_display=max_display,
                max_per_beneficiary_quote=max_quote,
            ),
        ))
    return out


def apply_verdict(match: AidMatch, verdict: VerifierVerdict) -> AidMatch:
    """Apply the LLM verifier's verdict. It may only downgrade the tier
    (compatible -> por_verificar, any -> descartada); it can never upgrade."""
    target: AidTier = {
        "confirma": match.tier,
        "duda": "por_verificar",
        "rechaza": "descartada",
    }[verdict.verdict]  # type: ignore[assignment]
    new_tier = target if _TIER_RANK[target] > _TIER_RANK[match.tier] else match.tier
    failed = list(match.failed_requirements)
    if verdict.verdict != "confirma":
        failed += [m for m in verdict.missing_info if m not in failed]
    return match.model_copy(
        update={"tier": new_tier, "verifier_verdict": verdict, "failed_requirements": failed}
    )
