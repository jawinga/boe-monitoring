"""Tests for coarse matching filter."""

import uuid
from datetime import date
from unittest.mock import patch

from db.models import Client
from ingestion.models import RegulatoryItem
from matching.coarse_filter import coarse_filter

_GESTORIA_ID = uuid.uuid4()


def _make_item(**kwargs) -> RegulatoryItem:
    defaults = dict(
        id=uuid.uuid4(),
        source="BOE",
        publication_date=date(2026, 3, 19),
        section="1",
        department="Ministerio de Prueba",
        title="Disposición de prueba",
        identificador="BOE-A-2026-TEST",
        affected_sectors=[],
        affected_entity_types=[],
        geographic_scope=[],
    )
    defaults.update(kwargs)
    return RegulatoryItem(**defaults)


def _make_client(**kwargs) -> Client:
    defaults = dict(
        id=uuid.uuid4(),
        gestoria_id=_GESTORIA_ID,
        cif="B12345678",
        name="Empresa Test SL",
        cnae_codes=[],
        entity_type="SL",
        provincia="Madrid",
        comunidad="Comunidad de Madrid",
    )
    defaults.update(kwargs)
    return Client(**defaults)


# ── Geographic matching ───────────────────────────────────────────────────────

def test_geographic_nacional_matches_all_clients():
    item = _make_item(geographic_scope=["nacional"])
    client = _make_client(provincia="Sevilla", comunidad="Andalucía")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert any("nacional" in r for r in candidates[0].overlap_reasons)


def test_geographic_empty_scope_treated_as_nacional():
    """An empty geographic_scope should be treated as nacional coverage."""
    item = _make_item(geographic_scope=[])
    client = _make_client(provincia="Bilbao", comunidad="País Vasco")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1


def test_geographic_specific_province_matches_client():
    item = _make_item(geographic_scope=["Andalucía"])
    client = _make_client(provincia="Sevilla", comunidad="Andalucía")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert any("Andalucía" in r for r in candidates[0].overlap_reasons)


def test_geographic_specific_excludes_other_region():
    item = _make_item(geographic_scope=["Andalucía"])
    client = _make_client(provincia="Madrid", comunidad="Comunidad de Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 0


def test_geographic_province_matches_provincia_field():
    item = _make_item(geographic_scope=["Madrid"])
    client = _make_client(provincia="Madrid", comunidad="Comunidad de Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1


# ── Entity type matching ──────────────────────────────────────────────────────

def test_entity_type_todas_matches_any_entity():
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=["todas"])
    client = _make_client(entity_type="autonomo")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    # geo(0.3) + entity(0.2) = 0.5
    assert candidates[0].coarse_score == pytest.approx(0.5)


def test_entity_type_empty_list_treated_as_todas():
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=[])
    client = _make_client(entity_type="SA")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert candidates[0].coarse_score == pytest.approx(0.5)


def test_entity_type_specific_match_adds_score():
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=["SL"])
    client_sl = _make_client(entity_type="SL")
    client_sa = _make_client(entity_type="SA")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client_sl, client_sa])

    sl_cand = next(c for c in candidates if c.client_id == client_sl.id)
    sa_cand = next(c for c in candidates if c.client_id == client_sa.id)

    # SL matches entity type, SA does not
    assert sl_cand.coarse_score == pytest.approx(0.5)   # geo(0.3) + entity(0.2)
    assert sa_cand.coarse_score == pytest.approx(0.3)   # geo(0.3) only


# ── Sector (CNAE) matching ────────────────────────────────────────────────────

def test_sector_match_adds_score():
    item = _make_item(geographic_scope=[], affected_sectors=["Hostelería"])
    client = _make_client(cnae_codes=["55"])

    with patch(
        "matching.coarse_filter.get_all_labels",
        return_value=["Servicios de alojamiento", "Hostelería"],
    ):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert candidates[0].coarse_score >= 0.5
    assert any("Sector" in r for r in candidates[0].overlap_reasons)


def test_sector_no_overlap_no_sector_score():
    # Explicit entity type that doesn't match the client so only geo score applies
    item = _make_item(
        geographic_scope=[],
        affected_sectors=["Hostelería"],
        affected_entity_types=["SA"],  # client is SL — no entity match
    )
    client = _make_client(cnae_codes=["6201"], entity_type="SL")  # Software — not Hostelería

    with patch("matching.coarse_filter.get_all_labels", return_value=["Programación informática"]):
        candidates = coarse_filter(item, [client])

    # Only geographic score (0.3) — no sector match, no entity match
    assert len(candidates) == 1
    assert candidates[0].coarse_score == pytest.approx(0.3)
    assert not any("Sector" in r for r in candidates[0].overlap_reasons)


def test_full_match_all_criteria():
    item = _make_item(
        geographic_scope=["nacional"],
        affected_sectors=["Hostelería"],
        affected_entity_types=["SL"],
    )
    client = _make_client(cnae_codes=["55"], entity_type="SL")

    with patch(
        "matching.coarse_filter.get_all_labels",
        return_value=["Servicios de alojamiento", "Hostelería"],
    ):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    # sector(0.5) + geo(0.3) + entity(0.2) = 1.0 but capped at 1.0
    assert candidates[0].coarse_score == pytest.approx(1.0)


# ── Threshold filtering ───────────────────────────────────────────────────────

def test_zero_score_client_excluded():
    """Client with no geo, sector, or entity overlap is filtered out."""
    item = _make_item(
        geographic_scope=["Cataluña"],
        affected_entity_types=["SA"],
        affected_sectors=["Hostelería"],
    )
    client = _make_client(
        provincia="Madrid",
        comunidad="Comunidad de Madrid",
        entity_type="SL",
        cnae_codes=[],
    )

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 0


def test_client_without_id_is_skipped():
    item = _make_item(geographic_scope=["nacional"])
    client = _make_client(id=None)  # no DB id yet

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 0


def test_item_without_id_raises():
    item = _make_item(id=None)
    client = _make_client()

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        with pytest.raises(AssertionError):
            coarse_filter(item, [client])


def test_multiple_clients_filtered_independently():
    item = _make_item(geographic_scope=["Andalucía"])
    clients = [
        _make_client(provincia="Sevilla", comunidad="Andalucía"),   # passes
        _make_client(provincia="Madrid", comunidad="Comunidad de Madrid"),  # filtered
        _make_client(provincia="Granada", comunidad="Andalucía"),   # passes
    ]

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, clients)

    assert len(candidates) == 2


import pytest
