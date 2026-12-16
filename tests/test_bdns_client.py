"""Tests for the BDNS client: record parsing, join key, deadline fallback."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

from ingestion.bdns_client import (
    add_business_days,
    extract_bdns_code,
    is_nominativa,
    parse_convocatoria,
    parse_deadline_from_text,
)
from ingestion.boe_client import EXTRACT_SECTIONS, RELEVANT_SECTIONS, _parse_items

FIXTURE = Path(__file__).parent / "fixtures" / "bdns_convocatoria_941239.json"


def _raw() -> dict:
    return json.loads(FIXTURE.read_text())


def test_parse_convocatoria_structured_fields():
    conv = parse_convocatoria(_raw())
    assert conv.codigo_bdns == "941239"
    assert conv.presupuesto_total == Decimal("150000000")
    assert conv.fecha_fin_solicitud == date(2026, 12, 23)
    assert conv.fecha_inicio_solicitud == date(2026, 11, 17)
    assert conv.sectores[0]["codigo"] == "72"
    assert conv.regiones == ["ES - ESPAÑA"]
    assert "GRAN EMPRESA" in conv.tipos_beneficiarios
    assert conv.url_bdns.endswith("/941239")
    assert conv.fecha_fin_verificar is False
    assert conv.effective_deadline == date(2026, 12, 23)


def test_parse_links_boe_via_anuncio_cve():
    raw = _raw()
    cve = raw["anuncios"][0].get("cve")
    conv = parse_convocatoria(raw)
    assert conv.boe_cve == cve
    if cve:
        assert conv.boe_url and cve in conv.boe_url


def test_missing_deadline_falls_back_to_text_and_is_flagged():
    raw = _raw()
    raw["fechaFinSolicitud"] = None
    conv = parse_convocatoria(raw)
    assert conv.fecha_fin_solicitud is None
    assert conv.fecha_fin_calculada == date(2026, 12, 23)  # "finalizará el 23 de diciembre de 2026"
    assert conv.fecha_fin_verificar is True
    assert conv.deadline_needs_verification


def test_missing_deadline_without_text_stays_none():
    raw = _raw()
    raw["fechaFinSolicitud"] = None
    raw["anuncios"] = []
    conv = parse_convocatoria(raw)
    assert conv.effective_deadline is None
    assert conv.fecha_fin_verificar is False


def test_amount_never_invented():
    raw = _raw()
    raw["presupuestoTotal"] = None
    assert parse_convocatoria(raw).presupuesto_total is None


def test_extract_bdns_code():
    assert extract_bdns_code("<p>BDNS(Identif.):905011</p> texto") == "905011"
    assert extract_bdns_code("BDNS (Identif.): 941239") == "941239"
    assert extract_bdns_code("sin código") is None


def test_is_nominativa():
    assert is_nominativa("CONCESIÓN SUBVENCIÓN NOMINATIVA A FAVOR DEL CLUB X")
    assert not is_nominativa("Convocatoria de ayudas a la digitalización de pymes")


def test_relative_deadline_business_days():
    text = (
        "El plazo de presentación de solicitudes será de quince días hábiles a partir del "
        "día siguiente al de la publicación de este extracto."
    )
    # Published Mon 2026-12-14 → 15 working days → Mon 2027-01-04 (no holidays modelled)
    assert parse_deadline_from_text(text, date(2026, 12, 14)) == add_business_days(
        date(2026, 12, 14), 15
    )


def test_relative_deadline_natural_days_numeric():
    text = "El plazo de presentación de solicitudes será de 20 días naturales a partir del día siguiente al de su publicación."
    assert parse_deadline_from_text(text, date(2026, 12, 1)) == date(2026, 12, 21)


def test_relative_deadline_needs_publication_date():
    text = "El plazo de presentación de solicitudes será de 10 días hábiles a partir del día siguiente a la publicación."
    assert parse_deadline_from_text(text, None) is None


def test_no_deadline_in_text():
    assert parse_deadline_from_text("Texto sin plazos.", date(2026, 12, 1)) is None


def test_add_business_days_skips_weekend():
    assert add_business_days(date(2026, 12, 18), 1) == date(2026, 12, 21)  # Fri → Mon


def test_vb_section_is_opt_in_not_in_regulatory_sections():
    assert "5B" in EXTRACT_SECTIONS
    assert "5B" not in RELEVANT_SECTIONS
    data = {"data": {"sumario": {"diario": [{"seccion": [
        {"codigo": "5B", "departamento": [{"nombre": "X", "item": [
            {"identificador": "BOE-B-2026-1", "titulo": "Extracto de la Resolución"}]}]},
    ]}]}}}
    assert _parse_items(data, "20261215") == []
    items = _parse_items(data, "20261215", EXTRACT_SECTIONS)
    assert [i.identificador for i in items] == ["BOE-B-2026-1"]
