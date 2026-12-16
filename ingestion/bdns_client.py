"""BDNS (Base de Datos Nacional de Subvenciones) API client.

Public, no-auth REST API: https://www.infosubvenciones.es/bdnstrans/api

Endpoints used (confirmed against the live API, see docs/ayudas-spike.md):
- GET /convocatorias/busqueda?fechaDesde=dd/MM/yyyy&fechaHasta=dd/MM/yyyy&vpd=GE
  &page=N&pageSize=M      → paged list, filtered by fechaRecepcion
- GET /convocatorias?numConv=<codigoBDNS>&vpd=GE → one full structured record

Amount (presupuestoTotal) and deadline (fechaFinSolicitud) are taken from the
structured fields only. When fechaFinSolicitud is missing we fall back to the
BOE extract text and flag the result as "verify".
"""

import re
import time
from collections.abc import Callable
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation

import httpx
import structlog

from ingestion.boe_client import _get_with_retry
from ingestion.models import Convocatoria

logger = structlog.get_logger(__name__)

BDNS_BASE_URL = "https://www.infosubvenciones.es/bdnstrans/api"
BDNS_FICHA_URL = "https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/{codigo}"
VPD = "GE"
PAGE_SIZE = 50
# The Swagger documents no rate limit, but the legal notice reserves the right
# to throttle abusive clients. Stay polite: ~1 request per 0.3 s on top of the
# ~0.7 s latency we measured.
REQUEST_DELAY = 0.3

# Direct awards to a named beneficiary are not calls anyone can apply to.
_NOMINATIVA_RE = re.compile(r"nominativ|concesi[oó]n directa", re.IGNORECASE)

_BDNS_CODE_RE = re.compile(r"BDNS\s*\(\s*Identif\.?\s*\)\s*:?\s*(\d{4,})", re.IGNORECASE)


def extract_bdns_code(text: str) -> str | None:
    """Return the join key from 'BDNS(Identif.):941239' in a BOE extract."""
    match = _BDNS_CODE_RE.search(text)
    return match.group(1) if match else None


def is_nominativa(descripcion: str) -> bool:
    return bool(_NOMINATIVA_RE.search(descripcion or ""))


def _to_date(value: object) -> date | None:
    if not value or not isinstance(value, str):
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _descriptions(values: object) -> list[str]:
    if not isinstance(values, list):
        return []
    return [
        v["descripcion"].strip()
        for v in values
        if isinstance(v, dict) and isinstance(v.get("descripcion"), str)
    ]


def _to_decimal(value: object) -> Decimal | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return Decimal(str(value))
    except InvalidOperation:
        return None


def _sleep() -> None:
    time.sleep(REQUEST_DELAY)


def list_convocatoria_codes(
    desde: date, hasta: date, client: httpx.Client | None = None
) -> list[dict]:
    """All list rows with fechaRecepcion in [desde, hasta], across pages."""
    own = client is None
    http = client or httpx.Client(timeout=30)
    rows: list[dict] = []
    try:
        page = 0
        while True:
            params = {
                "fechaDesde": desde.strftime("%d/%m/%Y"),
                "fechaHasta": hasta.strftime("%d/%m/%Y"),
                "vpd": VPD,
                "page": page,
                "pageSize": PAGE_SIZE,
            }
            response = _get_with_retry(
                http,
                f"{BDNS_BASE_URL}/convocatorias/busqueda",
                params=params,
                headers={"Accept": "application/json"},
            )
            body = response.json()
            rows.extend(body.get("content", []))
            if body.get("last", True) or not body.get("content"):
                break
            page += 1
            _sleep()
    finally:
        if own:
            http.close()
    logger.info("bdns_list_fetched", desde=str(desde), hasta=str(hasta), rows=len(rows))
    return rows


def fetch_convocatoria_raw(codigo: str, client: httpx.Client | None = None) -> dict | None:
    """Full BDNS record, or None if BDNS has no such call."""
    own = client is None
    http = client or httpx.Client(timeout=30)
    try:
        response = _get_with_retry(
            http,
            f"{BDNS_BASE_URL}/convocatorias",
            params={"numConv": codigo, "vpd": VPD},
            headers={"Accept": "application/json"},
        )
        data = response.json()
    except httpx.HTTPStatusError as e:
        if getattr(e.response, "status_code", None) == 404:
            return None
        raise
    finally:
        if own:
            http.close()
    return data if isinstance(data, dict) and data.get("codigoBDNS") else None


def parse_convocatoria(raw: dict) -> Convocatoria:
    """Map a BDNS record onto our Convocatoria model."""
    codigo = str(raw["codigoBDNS"])
    organo = raw.get("organo") or {}
    anuncios = raw.get("anuncios") or []
    anuncio = next((a for a in anuncios if isinstance(a, dict) and a.get("cve")), None)
    boe_cve = anuncio.get("cve") if anuncio else None

    sectores = [
        {"codigo": str(s["codigo"]).strip(), "descripcion": s.get("descripcion", "")}
        for s in raw.get("sectores") or []
        if isinstance(s, dict) and s.get("codigo")
    ]

    fecha_fin = _to_date(raw.get("fechaFinSolicitud"))
    conv = Convocatoria(
        codigo_bdns=codigo,
        titulo=(raw.get("descripcion") or "").strip(),
        organo_nivel1=organo.get("nivel1"),
        organo_nivel2=organo.get("nivel2"),
        organo_nivel3=organo.get("nivel3"),
        tipo_convocatoria=raw.get("tipoConvocatoria"),
        presupuesto_total=_to_decimal(raw.get("presupuestoTotal")),
        fecha_inicio_solicitud=_to_date(raw.get("fechaInicioSolicitud")),
        fecha_fin_solicitud=fecha_fin,
        tipos_beneficiarios=_descriptions(raw.get("tiposBeneficiarios")),
        sectores=sectores,
        regiones=_descriptions(raw.get("regiones")),
        descripcion_finalidad=raw.get("descripcionFinalidad"),
        fondos=_descriptions(raw.get("fondos")),
        mrr=raw.get("mrr"),
        abierto=raw.get("abierto"),
        url_bdns=BDNS_FICHA_URL.format(codigo=codigo),
        boe_cve=boe_cve,
        boe_url=(f"https://www.boe.es/diario_boe/txt.php?id={boe_cve}" if boe_cve else None),
        fecha_recepcion=_to_date(raw.get("fechaRecepcion")),
        fecha_publicacion_boe=_to_date(anuncio.get("datPublicacion")) if anuncio else None,
        raw=raw,
    )

    if fecha_fin is None and anuncio:
        texto = _strip_tags(anuncio.get("texto") or "")
        calculated = parse_deadline_from_text(texto, conv.fecha_publicacion_boe)
        if calculated:
            conv.fecha_fin_calculada = calculated
            conv.fecha_fin_verificar = True  # never present as certain
    return conv


# ── Deadline fallback: parse the extract text ───────────────────

_MONTHS = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6,
    "julio": 7, "agosto": 8, "septiembre": 9, "setiembre": 9, "octubre": 10,
    "noviembre": 11, "diciembre": 12,
}
_NUMBER_WORDS = {
    "un": 1, "una": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5, "seis": 6,
    "siete": 7, "ocho": 8, "nueve": 9, "diez": 10, "once": 11, "doce": 12,
    "trece": 13, "catorce": 14, "quince": 15, "dieciseis": 16, "diecisiete": 17,
    "dieciocho": 18, "diecinueve": 19, "veinte": 20, "veintiun": 21, "veintiuno": 21,
    "veintidos": 22, "veintitres": 23, "veinticuatro": 24, "veinticinco": 25,
    "treinta": 30, "cuarenta": 40, "cuarenta y cinco": 45, "sesenta": 60,
}
_EXPLICIT_RE = re.compile(
    r"(?:finaliz\w*|hasta|concluir\w*|terminar\w*|[uú]ltimo d[ií]a)\s+(?:el\s+)?(?:d[ií]a\s+)?"
    r"(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})",
    re.IGNORECASE,
)
_RELATIVE_RE = re.compile(
    r"(?:plazo[^.]{0,80}?(?:ser[aá]|es|de)\s+(?:de\s+)?)?"
    r"(\d{1,3}|[a-záéíóú]+(?: y [a-z]+)?)\s*(?:\(\d+\)\s*)?d[ií]as\s+(h[aá]biles|naturales)?"
    r"[^.]{0,100}?(?:siguiente|partir)[^.]{0,80}?publicaci[oó]n",
    re.IGNORECASE,
)


def _strip_tags(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html)).strip()


def _fold_basic(text: str) -> str:
    table = str.maketrans("áéíóúü", "aeiouu")
    return text.lower().translate(table)


def add_business_days(start: date, days: int) -> date:
    """Add working days (Mon-Fri). National/regional holidays are NOT modelled,
    which is why any result derived from this is flagged 'verify'."""
    current = start
    remaining = days
    while remaining > 0:
        current += timedelta(days=1)
        if current.weekday() < 5:
            remaining -= 1
    return current


def parse_deadline_from_text(text: str, publication_date: date | None) -> date | None:
    """Best-effort deadline from the extract text.

    Handles an explicit date ("finalizará el 23 de diciembre de 2026") and
    relative terms ("quince días hábiles a partir del día siguiente al de la
    publicación"), the latter computed from the BOE publication date. Returns
    None when neither is found. The caller must flag the result as 'verify'.
    """
    # Only sentences about the application window: other dates in an extract
    # (execution period, justification) must never be taken for the deadline.
    sentences = [
        sent for sent in re.split(r"(?<=[.;])\s+", text)
        if "plazo" in _fold_basic(sent) and "solicitud" in _fold_basic(sent)
    ]
    text = " ".join(sentences)
    for match in _EXPLICIT_RE.finditer(text):
        month = _MONTHS.get(_fold_basic(match.group(2)))
        if month:
            try:
                return date(int(match.group(3)), month, int(match.group(1)))
            except ValueError:
                continue

    if publication_date is None:
        return None
    match = _RELATIVE_RE.search(_fold_basic(text))
    if not match:
        return None
    raw_n = match.group(1).strip()
    n = int(raw_n) if raw_n.isdigit() else _NUMBER_WORDS.get(raw_n)
    if not n:
        return None
    if (match.group(2) or "").startswith("h"):
        return add_business_days(publication_date, n)
    return publication_date + timedelta(days=n)  # "días naturales" (or unspecified)


# ── Orchestration helpers ───────────────────────────────────────

def fetch_convocatorias_between(
    desde: date,
    hasta: date,
    existing_lookup: Callable[[list[str]], set[str]] | None = None,
) -> tuple[list[Convocatoria], dict]:
    """Poll BDNS by fechaRecepcion and return parsed convocatorias.

    Rows reported by `existing_lookup` (already stored) and nominative direct awards are skipped
    before the (slow) detail request. Returns (convocatorias, stats).
    """
    stats = {"listed": 0, "skipped_existing": 0, "skipped_nominativa": 0,
             "fetched": 0, "not_found": 0, "failed": 0}
    out: list[Convocatoria] = []
    with httpx.Client(timeout=30) as http:
        rows = list_convocatoria_codes(desde, hasta, http)
        stats["listed"] = len(rows)
        skip_codes = (
            existing_lookup([str(r.get("numeroConvocatoria")) for r in rows])
            if existing_lookup
            else set()
        )
        for row in rows:
            codigo = str(row.get("numeroConvocatoria") or "").strip()
            if not codigo:
                continue
            if codigo in skip_codes:
                stats["skipped_existing"] += 1
                continue
            if is_nominativa(row.get("descripcion", "")):
                stats["skipped_nominativa"] += 1
                continue
            try:
                _sleep()
                raw = fetch_convocatoria_raw(codigo, http)
                if raw is None:
                    stats["not_found"] += 1
                    continue
                out.append(parse_convocatoria(raw))
                stats["fetched"] += 1
            except Exception as e:  # one bad record must not stop the poll
                stats["failed"] += 1
                logger.error("bdns_convocatoria_failed", codigo=codigo, error=str(e))
    return out, stats


def parse_date_arg(value: str) -> date:
    return datetime.strptime(value.replace("-", ""), "%Y%m%d").date()
