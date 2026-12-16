"""BOE Open Data API client."""

import time

import httpx
import structlog

from ingestion.models import BOEItem, BOESumario

logger = structlog.get_logger(__name__)

BOE_BASE_URL = "https://boe.es/datosabiertos/api"
BOE_XML_URL = "https://www.boe.es/diario_boe/xml.php"

# Sections relevant for gestorías: I (general), III (other)
# 2A/2B (appointments, civil service exams) excluded — no client impact
RELEVANT_SECTIONS = {"1", "3"}

# Section V-B (Anuncios — Otros anuncios oficiales) is where convocatoria
# extracts (BOE-B-…) are published, RD 130/2019 art. 6.2. Confirmed code "5B"
# on the live sumario. Deliberately NOT part of RELEVANT_SECTIONS: V-B has ~50
# items a day and only the extracts matter, so they go through the BDNS join
# (ingestion/ayudas_run.py) rather than the paid Claude extraction.
EXTRACT_SECTIONS = {"5B"}

# Retry policy for transient failures (timeouts, connection errors, 5xx).
MAX_ATTEMPTS = 3
RETRY_BACKOFF = 2.0  # seconds; multiplied by the attempt number


def _status_code(error: httpx.HTTPStatusError) -> int | None:
    code = getattr(error.response, "status_code", None)
    return code if isinstance(code, int) else None


def _get_with_retry(client: httpx.Client, url: str, **kwargs) -> httpx.Response:
    """GET with retries on transient errors only.

    Retries: timeouts, connection errors and 5xx responses.
    Never retries other 4xx — those won't succeed on a second try.
    """
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            response = client.get(url, **kwargs)
            response.raise_for_status()
            return response
        except httpx.HTTPStatusError as e:
            code = _status_code(e)
            if code is None or code < 500 or attempt == MAX_ATTEMPTS:
                raise
            logger.warning("boe_http_retry", url=url, status=code, attempt=attempt)
        except httpx.TransportError as e:
            if attempt == MAX_ATTEMPTS:
                raise
            logger.warning("boe_transport_retry", url=url, error=str(e), attempt=attempt)
        time.sleep(RETRY_BACKOFF * attempt)
    raise AssertionError("unreachable")  # pragma: no cover


def _ensure_list(value: dict | list) -> list:
    """Normalize API values that can be a single dict or a list of dicts."""
    if isinstance(value, list):
        return value
    return [value]
    

def fetch_sumario(date_str: str, sections: set[str] | None = None) -> BOESumario:
    """Fetch BOE daily summary for a date in YYYYMMDD format.

    `sections` selects which section codes to keep (default RELEVANT_SECTIONS)."""
    url = f"{BOE_BASE_URL}/boe/sumario/{date_str}"
    logger.info("fetching_boe_sumario", date=date_str, url=url)

    with httpx.Client(timeout=30) as client:
        try:
            response = _get_with_retry(client, url, headers={"Accept": "application/json"})
        except httpx.HTTPStatusError as e:
            if _status_code(e) == 404:
                # No BOE that day (Sunday / holiday). Not an error.
                logger.info("boe_not_published", date=date_str)
                return BOESumario(fecha_publicacion=date_str, items=[])
            raise
        data = response.json()

    items = _parse_items(data, date_str, sections)
    logger.info("sumario_fetched", date=date_str, total_items=len(items))
    return BOESumario(fecha_publicacion=date_str, items=items)


def _parse_items(
    data: dict, date_str: str, sections: set[str] | None = None
) -> list[BOEItem]:
    """Walk the sumario JSON tree and extract BOEItems from relevant sections."""
    items: list[BOEItem] = []
    seen: set[str] = set()

    diarios = _ensure_list(data["data"]["sumario"]["diario"])
    for diario in diarios:
        secciones = _ensure_list(diario.get("seccion", []))
        for seccion in secciones:
            codigo = seccion.get("codigo", "")
            if codigo not in (RELEVANT_SECTIONS if sections is None else sections):
                continue

            departamentos = _ensure_list(seccion.get("departamento", []))
            for dept in departamentos:
                dept_nombre = dept.get("nombre", "")
                # Items usually live under departamento → epigrafe → item,
                # but the BOE also places them directly under departamento.
                raw_items = list(_ensure_list(dept.get("item", [])))
                for epigrafe in _ensure_list(dept.get("epigrafe", [])):
                    raw_items.extend(_ensure_list(epigrafe.get("item", [])))

                for raw in raw_items:
                    identificador = (raw.get("identificador") or "").strip()
                    if not identificador:
                        # Without an id we can't fetch the text, and the DB
                        # upsert key would collide with other id-less items.
                        logger.warning(
                            "item_without_identificador_skipped",
                            titulo=raw.get("titulo", "")[:80],
                            seccion=codigo,
                        )
                        continue
                    if identificador in seen:
                        continue
                    seen.add(identificador)
                    url_pdf = raw.get("url_pdf")
                    items.append(BOEItem(
                        identificador=identificador,
                        titulo=raw.get("titulo", ""),
                        url_html=raw.get("url_html", ""),
                        url_xml=raw.get("url_xml", ""),
                        url_pdf=url_pdf if isinstance(url_pdf, dict) else None,
                        seccion_codigo=codigo,
                        departamento=dept_nombre,
                    ))
    return items


def fetch_item_xml(identificador: str) -> str:
    """Fetch full XML text for a BOE item by its identificador."""
    url = f"{BOE_XML_URL}?id={identificador}"
    logger.info("fetching_item_xml", identificador=identificador)

    with httpx.Client(timeout=30) as client:
        return _get_with_retry(client, url).text
