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
    # nacional(0.1) + todas(0.2) = 0.3
    assert candidates[0].coarse_score == pytest.approx(0.3)


def test_entity_type_empty_list_treated_as_todas():
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=[])
    client = _make_client(entity_type="SA")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    # nacional(0.1) + todas(0.2) = 0.3
    assert candidates[0].coarse_score == pytest.approx(0.3)


def test_entity_type_specific_match_adds_score():
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=["SL"])
    client_sl = _make_client(entity_type="SL")
    client_sa = _make_client(entity_type="SA")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client_sl, client_sa])

    # SL matches entity type: nacional(0.1) + entity(0.2) = 0.3
    # SA has no entity match: nacional(0.1) = 0.1 → below threshold, filtered out
    assert len(candidates) == 1
    sl_cand = candidates[0]
    assert sl_cand.client_id == client_sl.id
    assert sl_cand.coarse_score == pytest.approx(0.3)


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
    # Regulation targets specific sector (Hostelería) but client is software —
    # sector mismatch is a hard negative, so client should be filtered out.
    item = _make_item(
        geographic_scope=[],
        affected_sectors=["Hostelería"],
        affected_entity_types=["SA"],  # client is SL — no entity match
    )
    client = _make_client(cnae_codes=["6201"], entity_type="SL")  # Software — not Hostelería

    with patch("matching.coarse_filter.get_all_labels", return_value=["Programación informática"]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 0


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
    # sector(0.5) + nacional(0.1) + entity(0.2) = 0.8
    assert candidates[0].coarse_score == pytest.approx(0.8)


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


# ── Sector mismatch hard negative ────────────────────────────────────────────

def test_sector_specified_no_cnae_overlap_filtered_out():
    """Regulation targets fishing sector — dental clinic should NOT match."""
    item = _make_item(
        geographic_scope=["nacional"],
        affected_sectors=["pesca", "marítimo"],
        affected_entity_types=["todas"],
    )
    client = _make_client(cnae_codes=["8623"], entity_type="SL")

    with patch("matching.coarse_filter.get_all_labels", return_value=["Actividades odontológicas"]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 0


def test_no_sectors_nacional_todas_passes():
    """Universal regulation (no specific sectors) should match all clients."""
    item = _make_item(
        geographic_scope=["nacional"],
        affected_sectors=[],
        affected_entity_types=["todas"],
    )
    client = _make_client(cnae_codes=["8623"], entity_type="SL")

    with patch("matching.coarse_filter.get_all_labels", return_value=["Actividades odontológicas"]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1


# ── Geographic normalization ─────────────────────────────────────────────────

def test_geographic_comunidad_de_madrid_normalizes_to_madrid():
    """BOE's 'Comunidad de Madrid' should match a client with comunidad='Madrid'."""
    item = _make_item(geographic_scope=["Comunidad de Madrid"])
    client = _make_client(provincia="Madrid", comunidad="Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert any("Geographic" in r for r in candidates[0].overlap_reasons)


def test_geographic_comunidad_autonoma_prefix_normalizes():
    """BOE's 'Comunidad Autónoma de Andalucía' should match comunidad='Andalucía'."""
    item = _make_item(geographic_scope=["Comunidad Autónoma de Andalucía"])
    client = _make_client(provincia="Sevilla", comunidad="Andalucía")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1


def test_geographic_principado_de_asturias_normalizes():
    item = _make_item(geographic_scope=["Principado de Asturias"])
    client = _make_client(provincia="Oviedo", comunidad="Asturias")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1


def test_geographic_normalization_preserves_original_in_reasons():
    """The reason string should show the original BOE name, not the normalized form."""
    item = _make_item(geographic_scope=["Comunidad de Madrid"])
    client = _make_client(provincia="Madrid", comunidad="Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert any("Comunidad de Madrid" in r for r in candidates[0].overlap_reasons)


# ── Convenio colectivo matching ──────────────────────────────────────────────

def test_convenio_match_adds_score():
    """Regulation referencing 'hostelería' convenio should match client with that convenio."""
    item = _make_item(
        geographic_scope=["nacional"],
        convenios_colectivos=["hostelería"],
    )
    client = _make_client(convenio_colectivo="Hostelería")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    # nacional(0.1) + entity(0.2) + convenio(0.5) = 0.8
    assert candidates[0].coarse_score >= 0.5
    assert any("Convenio" in r for r in candidates[0].overlap_reasons)


def test_convenio_no_match_when_different():
    """Client with different convenio should not get convenio score."""
    item = _make_item(
        geographic_scope=["nacional"],
        affected_sectors=["hostelería"],
        convenios_colectivos=["hostelería"],
    )
    client = _make_client(convenio_colectivo="Comercio del metal")

    with patch("matching.coarse_filter.get_all_labels", return_value=["Programación informática"]):
        candidates = coarse_filter(item, [client])

    # Has sector mismatch (hostelería vs programación) and no convenio match
    assert len(candidates) == 0


def test_convenio_partial_match():
    """Partial string matching: 'oficinas' in 'Oficinas y despachos de Madrid'."""
    item = _make_item(
        geographic_scope=["nacional"],
        convenios_colectivos=["oficinas y despachos"],
    )
    client = _make_client(convenio_colectivo="Oficinas y despachos de Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert any("Convenio" in r for r in candidates[0].overlap_reasons)


def test_convenio_bypasses_sector_mismatch_hard_negative():
    """A convenio match (0.5) should bypass the sector mismatch hard negative."""
    item = _make_item(
        geographic_scope=["nacional"],
        affected_sectors=["construcción"],
        convenios_colectivos=["comercio del metal"],
    )
    client = _make_client(
        cnae_codes=["4711"],
        convenio_colectivo="Comercio del metal",
    )

    with patch("matching.coarse_filter.get_all_labels", return_value=["Comercio al por menor"]):
        candidates = coarse_filter(item, [client])

    # No sector match (construcción vs comercio), but convenio matches → score >= 0.5
    # so sector mismatch hard negative doesn't apply
    assert len(candidates) == 1


def test_no_convenio_on_client_skips_convenio_check():
    """Client without convenio_colectivo should not crash or get convenio score."""
    item = _make_item(
        geographic_scope=["nacional"],
        convenios_colectivos=["hostelería"],
        affected_entity_types=["todas"],
    )
    client = _make_client(convenio_colectivo=None)

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    # nacional(0.1) + todas(0.2) = 0.3 → passes threshold
    assert len(candidates) == 1
    assert not any("Convenio" in r for r in candidates[0].overlap_reasons)


# ══ Regression tests for issue #10 ═══════════════════════════════════════════
# These use the REAL CNAE table (no get_all_labels patch) where codes matter.


def test_sector_given_as_cnae_code_matches_client_code():
    """Bug: '4711' was compared as text inside labels, so codes never matched."""
    item = _make_item(geographic_scope=["nacional"], affected_sectors=["4711"])
    client = _make_client(cnae_codes=["4711"])

    candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert candidates[0].coarse_score >= 0.5


def test_sector_division_code_matches_more_specific_client_code():
    """Regulation for division 56 (food & drink services) covers client 56.11."""
    item = _make_item(affected_sectors=["56"])
    client = _make_client(cnae_codes=["5611"])

    assert len(coarse_filter(item, [client])) == 1


def test_sector_specific_code_matches_broader_client_code():
    """Client only registered at division level still matches a class-level rule."""
    item = _make_item(affected_sectors=["47.11"])
    client = _make_client(cnae_codes=["47"])

    assert len(coarse_filter(item, [client])) == 1


def test_sector_code_in_another_division_does_not_match():
    item = _make_item(affected_sectors=["4711"])
    client = _make_client(cnae_codes=["8623"])  # dental

    assert coarse_filter(item, [client]) == []


def test_sector_code_matches_cnae_2009_client_code():
    """Client with old code 5610 (resolves to 56.1) matches a rule for 56."""
    item = _make_item(affected_sectors=["56"])
    client = _make_client(cnae_codes=["5610"])

    assert len(coarse_filter(item, [client])) == 1


def test_sector_tag_is_accent_insensitive():
    item = _make_item(affected_sectors=["hosteleria"])  # no accent
    client = _make_client(cnae_codes=["55"])

    with patch("matching.coarse_filter.get_all_labels", return_value=["Hostelería"]):
        assert len(coarse_filter(item, [client])) == 1


def test_very_short_sector_tag_is_ignored():
    """A tag like 'de' would be inside almost every label — must not match."""
    item = _make_item(affected_sectors=["de"])
    client = _make_client(cnae_codes=["62"])

    with patch("matching.coarse_filter.get_all_labels", return_value=["Programación de software"]):
        assert coarse_filter(item, [client]) == []


def test_regional_plus_entity_score_cannot_bypass_sector_mismatch():
    """Bug: regional (0.3) + entity (0.2) = 0.5 skipped the sector hard negative."""
    item = _make_item(
        geographic_scope=["Andalucía"],
        affected_sectors=["pesca"],
        affected_entity_types=["SL"],
    )
    client = _make_client(
        cnae_codes=["8623"], entity_type="SL", provincia="Sevilla", comunidad="Andalucía"
    )

    with patch("matching.coarse_filter.get_all_labels", return_value=["Actividades odontológicas"]):
        assert coarse_filter(item, [client]) == []


def test_regional_rule_excludes_client_in_other_region_even_with_sector_match():
    """Bug: a Catalonia-only rule reached a Madrid client with the same sector."""
    item = _make_item(geographic_scope=["Cataluña"], affected_sectors=["Hostelería"])
    client = _make_client(cnae_codes=["55"], provincia="Madrid", comunidad="Madrid")

    with patch("matching.coarse_filter.get_all_labels", return_value=["Hostelería"]):
        assert coarse_filter(item, [client]) == []


def test_regional_rule_keeps_client_with_unknown_location():
    """If we don't know where the client is, let Claude decide."""
    item = _make_item(geographic_scope=["Cataluña"], affected_sectors=["Hostelería"])
    client = _make_client(cnae_codes=["55"], provincia=None, comunidad=None)

    with patch("matching.coarse_filter.get_all_labels", return_value=["Hostelería"]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert any("unknown" in r for r in candidates[0].overlap_reasons)


def test_region_matches_client_that_only_has_provincia():
    """Bug: 'Andalucía' didn't match a client with provincia='Málaga' and no comunidad."""
    item = _make_item(geographic_scope=["Andalucía"])
    client = _make_client(provincia="Málaga", comunidad=None)

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        assert len(coarse_filter(item, [client])) == 1


def test_geographic_match_is_accent_insensitive():
    item = _make_item(geographic_scope=["Andalucia"])  # no accent
    client = _make_client(provincia="Sevilla", comunidad="Andalucía")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        assert len(coarse_filter(item, [client])) == 1


def test_co_official_province_names_match():
    item = _make_item(geographic_scope=["Gipuzkoa"])
    client = _make_client(provincia="Guipúzcoa", comunidad=None)

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        assert len(coarse_filter(item, [client])) == 1


@pytest.mark.parametrize("reg_type, client_type", [
    ("autónomo", "autonomo"),     # accent (the old prompt suggested the accented form)
    ("Autónomos", "autonomo"),    # plural
    ("asociación", "asociacion"),
    ("S.L.", "SL"),
    ("sociedad anónima", "SA"),
])
def test_entity_type_variants_match(reg_type, client_type):
    """Bug: 'autónomo' never matched clients stored as 'autonomo'."""
    item = _make_item(geographic_scope=["nacional"], affected_entity_types=[reg_type])
    client = _make_client(entity_type=client_type)

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert len(candidates) == 1
    assert candidates[0].coarse_score == pytest.approx(0.3)


def test_convenio_match_is_accent_insensitive():
    item = _make_item(convenios_colectivos=["hosteleria"])
    client = _make_client(convenio_colectivo="Hostelería de Málaga")

    with patch("matching.coarse_filter.get_all_labels", return_value=[]):
        candidates = coarse_filter(item, [client])

    assert any("Convenio" in r for r in candidates[0].overlap_reasons)
