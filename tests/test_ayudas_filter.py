"""Tests for the deterministic ayudas filter."""

import uuid
from datetime import date
from decimal import Decimal

from db.models import Client
from ingestion.models import Convocatoria
import pytest

from matching.ayudas_filter import apply_verdict, ayudas_filter, format_amount
from matching.models import CallRequirements, ExtractedRequirement, VerifierVerdict

TODAY = date(2026, 12, 16)
_GESTORIA = uuid.uuid4()


def _conv(**kw) -> Convocatoria:
    base = dict(
        codigo_bdns="941239",
        titulo="Ayudas I+D",
        presupuesto_total=Decimal("150000000"),
        fecha_fin_solicitud=date(2026, 12, 23),
        tipos_beneficiarios=["PYME Y PERSONAS FÍSICAS QUE DESARROLLAN ACTIVIDAD ECONÓMICA"],
        sectores=[{"codigo": "62", "descripcion": "Informática"}],
        regiones=["ES - ESPAÑA "],
    )
    base.update(kw)
    return Convocatoria(**base)


def _client(**kw) -> Client:
    base = dict(
        id=uuid.uuid4(), gestoria_id=_GESTORIA, cif="B12345678", name="Cliente SL",
        cnae_codes=["6201"], entity_type="SL", provincia="Madrid",
        comunidad="Comunidad de Madrid", num_employees=10,
    )
    base.update(kw)
    # LGS art. 13: tests about other rules assume the client is up to date unless they say otherwise.
    base["metadata"] = {"al_corriente_aeat_ss": True, **base.get("metadata", {})}
    return Client(**base)


def _run(conv, *clients):
    return ayudas_filter(conv, list(clients), TODAY)


def test_matches_open_national_call_with_amount_and_deadline():
    [(_, m)] = _run(_conv(), _client())
    assert m.amount_display == "150.000.000 €"
    assert m.deadline == date(2026, 12, 23)
    assert m.deadline_verify is False
    assert m.fit_reasons


def test_closed_call_never_matches():
    assert _run(_conv(fecha_fin_solicitud=date(2026, 12, 15)), _client()) == []


def test_closed_flag_is_ignored_when_dates_are_open():
    # BDNS reported abierto=false for an open window in a live sample.
    assert len(_run(_conv(abierto=False), _client())) == 1


def test_no_deadline_never_matches():
    assert _run(_conv(fecha_fin_solicitud=None), _client()) == []


def test_calculated_deadline_is_flagged_verify():
    conv = _conv(fecha_fin_solicitud=None, fecha_fin_calculada=date(2026, 12, 30),
                 fecha_fin_verificar=True)
    [(_, m)] = _run(conv, _client())
    assert m.deadline == date(2026, 12, 30)
    assert m.deadline_verify is True


def test_wrong_territory_excluded():
    conv = _conv(regiones=["ES61 - ANDALUCÍA"])
    assert _run(conv, _client(provincia="Madrid", comunidad="Madrid")) == []
    [(_, m)] = _run(conv, _client(provincia="Sevilla", comunidad="Andalucía"))
    assert any("andalucia" in r for r in m.fit_reasons)


def test_unknown_client_location_not_excluded_but_flagged():
    conv = _conv(regiones=["ES61 - ANDALUCÍA"])
    [(_, m)] = _run(conv, _client(provincia=None, comunidad=None))
    assert any("Ubicación" in f for f in m.failed_requirements)


def test_sector_mismatch_excluded_and_match_via_hierarchy():
    conv = _conv(sectores=[{"codigo": "72", "descripcion": "I+D"}])
    assert _run(conv, _client(cnae_codes=["5610"])) == []
    # 62 (software) vs 72 (R&D) do not overlap either
    assert _run(conv, _client(cnae_codes=["6201"])) == []
    broad = _conv(sectores=[{"codigo": "56", "descripcion": "Restauración"}])
    assert len(_run(broad, _client(cnae_codes=["5610"]))) == 1


def test_client_without_cnae_is_flagged_not_excluded():
    conv = _conv(sectores=[{"codigo": "72", "descripcion": "I+D"}])
    [(_, m)] = _run(conv, _client(cnae_codes=[]))
    assert any("CNAE" in f for f in m.failed_requirements)


def test_size_threshold_excludes_large_company_from_pyme_call():
    big = _client(num_employees=400)
    assert _run(_conv(), big) == []
    gran = _conv(tipos_beneficiarios=["GRAN EMPRESA"])
    assert len(_run(gran, big)) == 1
    assert _run(gran, _client(num_employees=10)) == []


def test_autonomo_matches_persona_fisica_actividad_call():
    conv = _conv(tipos_beneficiarios=["PERSONAS FÍSICAS QUE DESARROLLAN ACTIVIDAD ECONÓMICA"])
    assert len(_run(conv, _client(entity_type="autonomo", num_employees=0))) == 1


def test_nonprofit_call_excludes_companies():
    conv = _conv(tipos_beneficiarios=["SIN ÁNIMO DE LUCRO"])
    assert _run(conv, _client()) == []
    assert len(_run(conv, _client(entity_type="asociacion"))) == 1


def test_future_opening_is_noted():
    conv = _conv(fecha_inicio_solicitud=date(2026, 12, 20))
    [(_, m)] = _run(conv, _client())
    assert any("Solicitudes desde" in f for f in m.failed_requirements)


def test_every_match_has_fit_reasons():
    conv = _conv(sectores=[{"codigo": "62", "descripcion": "Informática"}])
    for _, m in _run(conv, _client(), _client(cnae_codes=[])):
        assert m.fit_reasons


def test_format_amount():
    assert format_amount(Decimal("20000000")) == "20.000.000 €"
    assert format_amount(None) == "Importe no indicado"


# --- confidence model ----------------------------------------------------------

def _req(kind, key=None, **kw) -> ExtractedRequirement:
    return ExtractedRequirement(key=key or kind, kind=kind, label=f"Req {kind}",
                                quote="texto literal", **kw)


def _reqs(*items, complete=True, **kw) -> CallRequirements:
    return CallRequirements(codigo_bdns="941239", requirements=list(items),
                            complete=complete, **kw)


def _tier_of(conv, client, reqs=None):
    out = ayudas_filter(conv, [client], TODAY, requirements=reqs, include_discarded=True)
    [(_, m)] = out
    return m


def _check(m, key):
    return next(c for c in m.checks if c.key == key)


def test_compatible_needs_complete_requirements():
    m = _tier_of(_conv(), _client(), _reqs())
    assert m.tier == "compatible"
    assert all(c.status == "cumple" for c in m.checks)


def test_no_requirements_is_never_compatible():
    assert _tier_of(_conv(), _client(), None).tier == "por_verificar"


def test_incomplete_requirements_never_compatible():
    assert _tier_of(_conv(), _client(), _reqs(complete=False)).tier == "por_verificar"


def test_computed_deadline_blocks_compatible():
    conv = _conv(fecha_fin_solicitud=None, fecha_fin_calculada=date(2026, 12, 30),
                 fecha_fin_verificar=True)
    m = _tier_of(conv, _client(), _reqs())
    assert m.tier == "por_verificar"
    assert _check(m, "plazo_fin").status == "desconocido"


def test_unknown_client_data_is_desconocido_with_needed_field():
    reqs = _reqs(_req("facturacion", max_value=10_000_000, unit="EUR"))
    m = _tier_of(_conv(), _client(), reqs)
    c = _check(m, "facturacion")
    assert c.status == "desconocido" and c.needs_client_field == "facturacion_anual"
    assert c.source == "bases" and c.evidence_quote == "texto literal"
    assert m.tier == "por_verificar"


def test_unknown_sector_and_territory_and_entity_are_desconocido():
    conv = _conv(sectores=[{"codigo": "72"}])  # national: territory is a cumple anchor
    m = _tier_of(conv, _client(cnae_codes=[]), _reqs())
    assert _check(m, "sector").needs_client_field == "cnae_codes"
    assert m.tier == "por_verificar"
    m = _tier_of(_conv(regiones=["ES61 - ANDALUCÍA"]),
                 _client(entity_type=None, provincia="Sevilla", comunidad="Andalucía"), _reqs())
    assert _check(m, "beneficiario").needs_client_field == "entity_type"
    assert m.tier == "por_verificar"
    conv = _conv(regiones=["ES61 - ANDALUCÍA"])
    m = _tier_of(conv, _client(provincia=None, comunidad=None), _reqs())
    assert _check(m, "territorio").needs_client_field == "provincia"
    assert m.tier == "por_verificar"


@pytest.mark.parametrize("value,expected", [
    (9_999_999, "cumple"), (10_000_000, "desconocido"), (10_000_001, "no_cumple"),
])
def test_facturacion_max_boundary(value, expected):
    reqs = _reqs(_req("facturacion", max_value=10_000_000, unit="EUR"))
    m = _tier_of(_conv(), _client(metadata={"facturacion_anual": value}), reqs)
    assert _check(m, "facturacion").status == expected
    assert m.tier == {"cumple": "compatible", "desconocido": "por_verificar",
                      "no_cumple": "descartada"}[expected]


@pytest.mark.parametrize("value,expected", [
    (99_999, "no_cumple"), (100_000, "desconocido"), (100_001, "cumple"),
])
def test_facturacion_min_boundary(value, expected):
    reqs = _reqs(_req("facturacion", min_value=100_000, unit="EUR"))
    m = _tier_of(_conv(), _client(metadata={"facturacion_anual": value}), reqs)
    assert _check(m, "facturacion").status == expected


def test_facturacion_range_and_garbage_value():
    reqs = _reqs(_req("facturacion", min_value=1, max_value=10, unit="EUR"))
    assert _check(_tier_of(_conv(), _client(metadata={"facturacion_anual": 5}), reqs),
                  "facturacion").status == "cumple"
    m = _tier_of(_conv(), _client(metadata={"facturacion_anual": "mucho"}), reqs)
    assert _check(m, "facturacion").status == "desconocido"


def test_requirement_without_thresholds_is_desconocido():
    reqs = _reqs(_req("facturacion"))
    m = _tier_of(_conv(), _client(metadata={"facturacion_anual": 5}), reqs)
    assert _check(m, "facturacion").status == "desconocido"


def test_antiguedad_min_by_date():
    reqs = _reqs(_req("antiguedad", min_value=3, unit="anos"))
    for fc, expected in [("2023-12-15", "cumple"), ("2023-12-16", "desconocido"),
                         ("2023-12-17", "no_cumple")]:
        m = _tier_of(_conv(), _client(metadata={"fecha_constitucion": fc}), reqs)
        assert _check(m, "antiguedad").status == expected, fc


def test_antiguedad_max_start_ups():
    reqs = _reqs(_req("antiguedad", max_value=5, unit="anos"))
    young = _tier_of(_conv(), _client(metadata={"fecha_constitucion": "2024-01-01"}), reqs)
    old = _tier_of(_conv(), _client(metadata={"fecha_constitucion": "2010-01-01"}), reqs)
    assert _check(young, "antiguedad").status == "cumple"
    assert _check(old, "antiguedad").status == "no_cumple"
    assert old.tier == "descartada"


def test_antiguedad_missing_or_bad_date():
    reqs = _reqs(_req("antiguedad", min_value=3, unit="anos"))
    m = _tier_of(_conv(), _client(), reqs)
    c = _check(m, "antiguedad")
    assert c.status == "desconocido" and c.needs_client_field == "fecha_constitucion"
    m = _tier_of(_conv(), _client(metadata={"fecha_constitucion": "ayer"}), reqs)
    assert _check(m, "antiguedad").status == "desconocido"


def test_tamano_by_employees_and_unknown_size():
    reqs = _reqs(_req("tamano", max_value=50, unit="empleados"))
    assert _check(_tier_of(_conv(), _client(num_employees=49), reqs), "tamano").status == "cumple"
    assert _check(_tier_of(_conv(), _client(num_employees=50), reqs), "tamano").status == "desconocido"
    assert _check(_tier_of(_conv(), _client(num_employees=51), reqs), "tamano").status == "no_cumple"
    # No machine-readable thresholds: never cumple, asks for tamano_pyme if missing
    reqs = _reqs(_req("tamano"))
    c = _check(_tier_of(_conv(), _client(), reqs), "tamano")
    assert c.status == "desconocido" and c.needs_client_field == "tamano_pyme"
    c = _check(_tier_of(_conv(), _client(metadata={"tamano_pyme": "pequena"}), reqs), "tamano")
    assert c.status == "desconocido" and c.client_value == "pequena"


def test_deudas_aeat_ss():
    reqs = _reqs(_req("deudas_aeat_ss"))
    assert _check(_tier_of(_conv(), _client(metadata={"al_corriente_aeat_ss": True}), reqs),
                  "deudas_aeat_ss").status == "cumple"
    m = _tier_of(_conv(), _client(metadata={"al_corriente_aeat_ss": False}), reqs)
    assert _check(m, "deudas_aeat_ss").status == "no_cumple" and m.tier == "descartada"
    c = _check(_tier_of(_conv(), _client(metadata={"al_corriente_aeat_ss": None}), reqs), "deudas_aeat_ss")
    assert c.status == "desconocido" and c.needs_client_field == "al_corriente_aeat_ss"


def test_de_minimis():
    reqs = _reqs(_req("de_minimis"))
    c = _check(_tier_of(_conv(), _client(), reqs), "de_minimis")
    assert c.status == "desconocido" and c.needs_client_field == "de_minimis_usado_eur"
    # cap exhausted
    assert _check(_tier_of(_conv(), _client(metadata={"de_minimis_usado_eur": 300_000}), reqs),
                  "de_minimis").status == "no_cumple"
    # room left but the aid amount is unknown: cannot promise
    assert _check(_tier_of(_conv(), _client(metadata={"de_minimis_usado_eur": 10_000}), reqs),
                  "de_minimis").status == "desconocido"
    # verified per-beneficiary maximum fits in the remaining room
    reqs2 = _reqs(_req("de_minimis"), max_per_beneficiary_eur=50_000,
                  max_per_beneficiary_quote="hasta 50.000 euros")
    assert _check(_tier_of(_conv(), _client(metadata={"de_minimis_usado_eur": 10_000}), reqs2),
                  "de_minimis").status == "cumple"


def test_project_and_other_requirements_always_need_a_human():
    reqs = _reqs(_req("proyecto_financiable"), _req("otro"), _req("inversion_minima", min_value=1))
    m = _tier_of(_conv(), _client(metadata={"facturacion_anual": 1}), reqs)
    for k in ("proyecto_financiable", "otro", "inversion_minima"):
        assert _check(m, k).status == "desconocido"
    assert m.tier == "por_verificar"


# hard negatives ------------------------------------------------------------------

def test_hard_negatives_are_descartada_when_requested():
    cases = [
        (_conv(fecha_fin_solicitud=date(2026, 12, 15)), _client(), "plazo"),
        (_conv(sectores=[{"codigo": "72"}]), _client(cnae_codes=["5610"]), "sector"),
        (_conv(regiones=["ES61 - ANDALUCÍA"]), _client(), "territorio"),
        (_conv(tipos_beneficiarios=["GRAN EMPRESA"]), _client(num_employees=5), "beneficiario"),
    ]
    for conv, client, key in cases:
        assert ayudas_filter(conv, [client], TODAY) == []
        m = _tier_of(conv, client)
        assert m.tier == "descartada"
        assert _check(m, key).status == "no_cumple"


def test_no_deadline_never_returned_even_with_include_discarded():
    assert ayudas_filter(_conv(fecha_fin_solicitud=None), [_client()], TODAY,
                         include_discarded=True) == []


def test_discarded_hidden_by_default_with_requirements():
    reqs = _reqs(_req("deudas_aeat_ss"))
    c = _client(metadata={"al_corriente_aeat_ss": False})
    assert ayudas_filter(_conv(), [c], TODAY, requirements=reqs) == []
    assert len(ayudas_filter(_conv(), [c], TODAY, requirements=reqs, include_discarded=True)) == 1


# amounts -------------------------------------------------------------------------

def test_presupuesto_total_is_formatted_number_only():
    m = _tier_of(_conv(), _client())
    assert m.presupuesto_total_display == "150.000.000 €"
    assert m.amount_display == "150.000.000 €"
    assert _tier_of(_conv(presupuesto_total=None), _client()).presupuesto_total_display is None


def test_max_per_beneficiary_requires_value_and_quote():
    # No requirements, or quote missing: nothing is derived from the call budget.
    assert _tier_of(_conv(), _client()).max_per_beneficiary_display is None
    m = _tier_of(_conv(), _client(), _reqs(max_per_beneficiary_eur=75_000))
    assert m.max_per_beneficiary_display is None and m.max_per_beneficiary_quote is None
    m = _tier_of(_conv(), _client(), _reqs(max_per_beneficiary_quote="hasta 75.000 euros"))
    assert m.max_per_beneficiary_display is None
    m = _tier_of(_conv(), _client(), _reqs(max_per_beneficiary_eur=75_000,
                                           max_per_beneficiary_quote="hasta 75.000 euros"))
    assert m.max_per_beneficiary_display == "75.000 €"
    assert m.max_per_beneficiary_quote == "hasta 75.000 euros"


# apply_verdict -------------------------------------------------------------------

def _verdict(label, **kw) -> VerifierVerdict:
    return VerifierVerdict(verdict=label, **kw)


def test_apply_verdict_confirma_keeps_tier():
    m = _tier_of(_conv(), _client(), _reqs())
    out = apply_verdict(m, _verdict("confirma"))
    assert out.tier == "compatible" and out.verifier_verdict.verdict == "confirma"
    assert m.verifier_verdict is None  # original untouched


def test_apply_verdict_downgrades():
    m = _tier_of(_conv(), _client(), _reqs())
    out = apply_verdict(m, _verdict("duda", missing_info=["Confirmar plazo"]))
    assert out.tier == "por_verificar" and "Confirmar plazo" in out.failed_requirements
    assert apply_verdict(m, _verdict("rechaza")).tier == "descartada"


@pytest.mark.parametrize("start", ["compatible", "por_verificar", "descartada"])
@pytest.mark.parametrize("label", ["confirma", "duda", "rechaza"])
def test_apply_verdict_never_upgrades(start, label):
    rank = {"compatible": 0, "por_verificar": 1, "descartada": 2}
    m = _tier_of(_conv(), _client(), _reqs()).model_copy(update={"tier": start})
    assert rank[apply_verdict(m, _verdict(label)).tier] >= rank[start]


# --- integration hardening: hidden exclusions, LGS debt rule, age at deadline, unknown headcount ---

def _creq(**kw):
    from matching.models import CallRequirements
    return CallRequirements(codigo_bdns="X", complete=True, **kw)


def test_exclusions_from_bases_block_compatible_tier():
    from datetime import date
    from matching.ayudas_filter import ayudas_filter
    conv, client = _conv(), _client()
    client.metadata = {"al_corriente_aeat_ss": True}
    out = ayudas_filter(conv, [client], today=date(2026, 12, 1),
                        requirements=_creq(exclusions=["Quedan excluidas las empresas de producción primaria agrícola"]))
    assert out and out[0][1].tier == "por_verificar"
    assert any(c.key == "exclusion_1" and c.status == "desconocido" and c.evidence_quote for c in out[0][1].checks)


def test_general_debt_rule_applies_even_if_extract_is_silent():
    from datetime import date
    from matching.ayudas_filter import ayudas_filter
    conv, client = _conv(), _client()
    client.metadata = {"al_corriente_aeat_ss": False}
    assert ayudas_filter(conv, [client], today=date(2026, 12, 1), requirements=_creq()) == []
    client.metadata = {}
    out = ayudas_filter(conv, [client], today=date(2026, 12, 1), requirements=_creq())
    assert out[0][1].tier == "por_verificar"
    assert any(c.key == "deudas_lgs" and c.needs_client_field == "al_corriente_aeat_ss" for c in out[0][1].checks)


def test_max_age_is_measured_at_the_end_of_the_application_window():
    from datetime import date
    from matching.ayudas_filter import _requirement_check
    from matching.models import ExtractedRequirement
    conv, client = _conv(), _client()
    client.metadata = {"fecha_constitucion": "2025-01-15"}
    r = ExtractedRequirement(key="a", kind="antiguedad", label="l", quote="q" * 10, max_value=2, unit="anos")
    # young today, exactly two years old on the deadline: 'inferior a dos' excludes equality
    assert _requirement_check(r, client, date(2026, 12, 1), _creq(), deadline=date(2027, 1, 15)).status == "desconocido"
    assert _requirement_check(r, client, date(2026, 12, 1), _creq(), deadline=date(2027, 3, 1)).status == "no_cumple"
    assert _requirement_check(r, client, date(2026, 12, 1), _creq(), deadline=date(2026, 12, 20)).status == "cumple"


def test_zero_employees_without_declared_size_is_unknown_not_zero():
    from datetime import date
    from matching.ayudas_filter import _requirement_check
    from matching.models import ExtractedRequirement
    conv, client = _conv(), _client()
    client.num_employees, client.metadata = 0, {}
    r = ExtractedRequirement(key="t", kind="tamano", label="l", quote="q" * 10, max_value=50, unit="empleados")
    chk = _requirement_check(r, client, date(2026, 12, 1), _creq())
    assert chk.status == "desconocido" and chk.needs_client_field == "num_employees"


def test_empty_sector_list_is_desconocido_and_never_compatible():
    [(_, m)] = _run(_conv(sectores=[]), _client())
    sector = next(c for c in m.checks if c.key == "sector")
    assert sector.status == "desconocido"
    assert m.tier == "por_verificar"


def test_percentage_cap_is_never_shown_as_amount():
    from matching.models import CallRequirements

    reqs = CallRequirements(
        codigo_bdns="941239", complete=True, max_per_beneficiary_eur=50.0,
        max_per_beneficiary_quote="hasta el 50% de los gastos subvencionables por beneficiario",
    )
    [(_, m)] = ayudas_filter(_conv(), [_client()], TODAY, requirements=reqs)
    assert m.max_per_beneficiary_display is None
    assert m.max_per_beneficiary_quote is None


def test_empty_region_list_is_desconocido_and_never_compatible():
    [(_, m)] = _run(_conv(regiones=[]), _client())
    territorio = next(c for c in m.checks if c.key == "territorio")
    assert territorio.status == "desconocido"
    assert m.tier == "por_verificar"


def test_empty_beneficiary_list_is_desconocido_and_never_compatible():
    [(_, m)] = _run(_conv(tipos_beneficiarios=[]), _client())
    beneficiario = next(c for c in m.checks if c.key == "beneficiario")
    assert beneficiario.status == "desconocido"
    assert m.tier == "por_verificar"
