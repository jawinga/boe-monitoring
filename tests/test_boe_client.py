"""Tests for BOE API client."""

import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

FIXTURE_DIR = Path(__file__).parent / "fixtures"


def _load_sumario_fixture() -> dict:
    return json.loads((FIXTURE_DIR / "sumario_sample.json").read_text())


# ── _ensure_list ─────────────────────────────────────────────────────────────

def test_ensure_list_wraps_dict():
    from ingestion.boe_client import _ensure_list

    result = _ensure_list({"key": "value"})
    assert result == [{"key": "value"}]


def test_ensure_list_passes_list_through():
    from ingestion.boe_client import _ensure_list

    items = [{"a": 1}, {"b": 2}]
    assert _ensure_list(items) is items


def test_ensure_list_empty_list():
    from ingestion.boe_client import _ensure_list

    assert _ensure_list([]) == []


# ── _parse_items ──────────────────────────────────────────────────────────────

def test_parse_items_returns_nonempty_list():
    from ingestion.boe_client import _parse_items

    data = _load_sumario_fixture()
    items = _parse_items(data, "20260319")
    assert len(items) > 0


def test_parse_items_fields_populated():
    from ingestion.boe_client import _parse_items

    data = _load_sumario_fixture()
    items = _parse_items(data, "20260319")
    for item in items:
        assert item.identificador, "identificador should not be empty"
        assert item.titulo, "titulo should not be empty"


def test_parse_items_only_relevant_sections():
    from ingestion.boe_client import RELEVANT_SECTIONS, _parse_items

    data = _load_sumario_fixture()
    items = _parse_items(data, "20260319")
    for item in items:
        assert item.seccion_codigo in RELEVANT_SECTIONS, (
            f"Unexpected section code: {item.seccion_codigo}"
        )


def test_parse_items_department_populated():
    from ingestion.boe_client import _parse_items

    data = _load_sumario_fixture()
    items = _parse_items(data, "20260319")
    # At least some items should have a non-empty department
    departments = [i.departamento for i in items if i.departamento]
    assert len(departments) > 0


def test_parse_items_skips_irrelevant_section():
    """Inject a section with code '5' (irrelevant) and verify it's ignored."""
    from ingestion.boe_client import _parse_items

    data = _load_sumario_fixture()
    # Add a fake section 5 with one item
    fake_section = {
        "codigo": "5",
        "nombre": "V. Anuncios",
        "departamento": [
            {
                "nombre": "BOE",
                "epigrafe": [
                    {
                        "nombre": "Test",
                        "item": {
                            "identificador": "BOE-B-2026-9999",
                            "titulo": "Anuncio irrelevante",
                            "url_html": "",
                            "url_xml": "",
                            "url_pdf": None,
                        },
                    }
                ],
            }
        ],
    }
    data_copy = json.loads(json.dumps(data))
    data_copy["data"]["sumario"]["diario"][0]["seccion"].append(fake_section)

    items = _parse_items(data_copy, "20260319")
    ids = [i.identificador for i in items]
    assert "BOE-B-2026-9999" not in ids


# ── fetch_sumario ─────────────────────────────────────────────────────────────

def test_fetch_sumario_returns_boe_sumario():
    from ingestion.boe_client import fetch_sumario

    fixture = _load_sumario_fixture()
    mock_response = MagicMock()
    mock_response.json.return_value = fixture
    mock_response.raise_for_status.return_value = None

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        MockClient.return_value.__enter__.return_value.get.return_value = mock_response
        result = fetch_sumario("20260319")

    assert result.fecha_publicacion == "20260319"
    assert len(result.items) > 0


def test_fetch_sumario_propagates_non_404_client_error():
    import httpx
    from ingestion.boe_client import fetch_sumario

    mock_response = MagicMock()
    mock_response.raise_for_status.side_effect = httpx.HTTPStatusError(
        "400 Bad Request", request=MagicMock(), response=MagicMock(status_code=400)
    )

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.return_value = mock_response
        with pytest.raises(httpx.HTTPStatusError):
            fetch_sumario("20000101")

    # 4xx is never retried
    assert mock_get.call_count == 1


# ── fetch_item_xml ────────────────────────────────────────────────────────────

def test_fetch_item_xml_returns_text():
    from ingestion.boe_client import fetch_item_xml

    xml_content = (FIXTURE_DIR / "disposicion_sample.xml").read_text()
    mock_response = MagicMock()
    mock_response.text = xml_content
    mock_response.raise_for_status.return_value = None

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        MockClient.return_value.__enter__.return_value.get.return_value = mock_response
        result = fetch_item_xml("BOE-A-2026-6400")

    assert len(result) > 0
    assert "BOE-A-2026-6400" in result


def test_fetch_item_xml_uses_correct_url():
    from ingestion.boe_client import BOE_XML_URL, fetch_item_xml

    mock_response = MagicMock()
    mock_response.text = "<xml/>"
    mock_response.raise_for_status.return_value = None

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.return_value = mock_response
        fetch_item_xml("BOE-A-2026-6400")

    called_url = mock_get.call_args[0][0]
    assert "BOE-A-2026-6400" in called_url
    assert BOE_XML_URL in called_url


# ── Robustness (issue #8) ─────────────────────────────────────────────────────

def _http_error(code: int):
    import httpx

    return httpx.HTTPStatusError(
        f"{code}", request=MagicMock(), response=MagicMock(status_code=code)
    )


def _ok_response(**attrs):
    resp = MagicMock(**attrs)
    resp.raise_for_status.return_value = None
    return resp


@pytest.fixture(autouse=False)
def no_sleep():
    with patch("ingestion.boe_client.time.sleep") as s:
        yield s


def test_fetch_sumario_404_means_no_boe_that_day(no_sleep):
    """Regression: Sundays/holidays return 404; that must not crash the run."""
    from ingestion.boe_client import fetch_sumario

    resp = MagicMock()
    resp.raise_for_status.side_effect = _http_error(404)

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.return_value = resp
        result = fetch_sumario("20261225")

    assert result.items == []
    assert result.fecha_publicacion == "20261225"
    assert mock_get.call_count == 1  # 404 is not retried


def test_fetch_sumario_retries_5xx_then_succeeds(no_sleep):
    from ingestion.boe_client import fetch_sumario

    failing = MagicMock()
    failing.raise_for_status.side_effect = _http_error(503)
    ok = _ok_response()
    ok.json.return_value = _load_sumario_fixture()

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.side_effect = [failing, ok]
        result = fetch_sumario("20260319")

    assert mock_get.call_count == 2
    assert len(result.items) > 0


def test_fetch_item_xml_retries_timeouts(no_sleep):
    import httpx
    from ingestion.boe_client import fetch_item_xml

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.side_effect = [httpx.ReadTimeout("slow"), _ok_response(text="<xml/>")]
        assert fetch_item_xml("BOE-A-2026-1") == "<xml/>"

    assert mock_get.call_count == 2


def test_fetch_item_xml_gives_up_after_max_attempts(no_sleep):
    import httpx
    from ingestion.boe_client import MAX_ATTEMPTS, fetch_item_xml

    with patch("ingestion.boe_client.httpx.Client") as MockClient:
        mock_get = MockClient.return_value.__enter__.return_value.get
        mock_get.side_effect = httpx.ConnectError("down")
        with pytest.raises(httpx.ConnectError):
            fetch_item_xml("BOE-A-2026-1")

    assert mock_get.call_count == MAX_ATTEMPTS


def _sumario(departamento: dict | list) -> dict:
    return {
        "data": {
            "sumario": {
                "diario": [{"seccion": [{"codigo": "1", "departamento": departamento}]}]
            }
        }
    }


def test_parse_items_reads_items_directly_under_departamento():
    """Regression: items without an epígrafe level were silently dropped."""
    from ingestion.boe_client import _parse_items

    data = _sumario({
        "nombre": "MINISTERIO DE HACIENDA",
        "item": {"identificador": "BOE-A-2026-100", "titulo": "Orden directa"},
    })
    items = _parse_items(data, "20260319")

    assert [i.identificador for i in items] == ["BOE-A-2026-100"]
    assert items[0].departamento == "MINISTERIO DE HACIENDA"


def test_parse_items_mixes_direct_and_epigrafe_items():
    from ingestion.boe_client import _parse_items

    data = _sumario({
        "nombre": "MINISTERIO",
        "item": [{"identificador": "BOE-A-1", "titulo": "a"}],
        "epigrafe": {"nombre": "Ayudas", "item": {"identificador": "BOE-A-2", "titulo": "b"}},
    })
    ids = {i.identificador for i in _parse_items(data, "20260319")}

    assert ids == {"BOE-A-1", "BOE-A-2"}


def test_parse_items_skips_items_without_identificador():
    """Regression: '' ids would all upsert onto the same DB row."""
    from ingestion.boe_client import _parse_items

    data = _sumario({
        "nombre": "MINISTERIO",
        "item": [
            {"identificador": "", "titulo": "sin id"},
            {"titulo": "tampoco"},
            {"identificador": "BOE-A-3", "titulo": "ok"},
        ],
    })
    ids = [i.identificador for i in _parse_items(data, "20260319")]

    assert ids == ["BOE-A-3"]


def test_parse_items_deduplicates_identificador():
    from ingestion.boe_client import _parse_items

    data = _sumario([
        {"nombre": "A", "item": {"identificador": "BOE-A-9", "titulo": "x"}},
        {"nombre": "B", "item": {"identificador": "BOE-A-9", "titulo": "x"}},
    ])

    assert len(_parse_items(data, "20260319")) == 1
