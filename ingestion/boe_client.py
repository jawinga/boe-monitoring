"""BOE Open Data API client."""

import httpx
import structlog

from ingestion.models import BOEItem, BOESumario

logger = structlog.get_logger(__name__)

BOE_BASE_URL = "https://boe.es/datosabiertos/api"
BOE_XML_URL = "https://www.boe.es/diario_boe/xml.php"

# Sections relevant for gestorías: I (general), III (other)
# 2A/2B (appointments, civil service exams) excluded — no client impact
RELEVANT_SECTIONS = {"1", "3"}


def _ensure_list(value: dict | list) -> list:
    """Normalize API values that can be a single dict or a list of dicts."""
    if isinstance(value, list):
        return value
    return [value]
    

def fetch_sumario(date_str: str) -> BOESumario:
    """Fetch BOE daily summary for a date in YYYYMMDD format."""
    url = f"{BOE_BASE_URL}/boe/sumario/{date_str}"
    logger.info("fetching_boe_sumario", date=date_str, url=url)

    with httpx.Client(timeout=30) as client:
        response = client.get(url, headers={"Accept": "application/json"})
        response.raise_for_status()
        data = response.json()

    items = _parse_items(data, date_str)
    logger.info("sumario_fetched", date=date_str, total_items=len(items))
    return BOESumario(fecha_publicacion=date_str, items=items)


def _parse_items(data: dict, date_str: str) -> list[BOEItem]:
    """Walk the sumario JSON tree and extract BOEItems from relevant sections."""
    items: list[BOEItem] = []

    diarios = _ensure_list(data["data"]["sumario"]["diario"])
    for diario in diarios:
        secciones = _ensure_list(diario.get("seccion", []))
        for seccion in secciones:
            codigo = seccion.get("codigo", "")
            if codigo not in RELEVANT_SECTIONS:
                continue

            departamentos = _ensure_list(seccion.get("departamento", []))
            for dept in departamentos:
                dept_nombre = dept.get("nombre", "")
                epigrafes = _ensure_list(dept.get("epigrafe", []))
                for epigrafe in epigrafes:
                    raw_items = epigrafe.get("item", [])
                    if isinstance(raw_items, dict):
                        raw_items = [raw_items]
                    for raw in raw_items:
                        url_pdf = raw.get("url_pdf")
                        items.append(BOEItem(
                            identificador=raw.get("identificador", ""),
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
        response = client.get(url)
        response.raise_for_status()
        return response.text
