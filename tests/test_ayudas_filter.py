"""Tests for the deterministic ayudas filter."""

import uuid
from datetime import date
from decimal import Decimal

from db.models import Client
from ingestion.models import Convocatoria
from matching.ayudas_filter import ayudas_filter, format_amount

TODAY = date(2026, 12, 16)
_GESTORIA = uuid.uuid4()


def _conv(**kw) -> Convocatoria:
    base = dict(
        codigo_bdns="941239",
        titulo="Ayudas I+D",
        presupuesto_total=Decimal("150000000"),
        fecha_fin_solicitud=date(2026, 12, 23),
        tipos_beneficiarios=["PYME Y PERSONAS FÍSICAS QUE DESARROLLAN ACTIVIDAD ECONÓMICA"],
        sectores=[],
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
