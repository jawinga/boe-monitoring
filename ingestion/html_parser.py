"""Extract clean text and metadata from BOE disposición XML."""

from bs4 import BeautifulSoup, Tag
import structlog

logger = structlog.get_logger(__name__)


def parse_item_xml(xml_text: str) -> tuple[str, dict]:
    """
    Parse a BOE item XML response.

    Returns:
        (clean_text, metadata) where metadata contains structured fields
        from the <metadatos> block.
    """
    soup = BeautifulSoup(xml_text, "lxml-xml")

    metadata = _extract_metadata(soup)
    clean_text = _extract_text(soup)

    logger.debug("item_parsed", identificador=metadata.get("identificador"), text_length=len(clean_text))
    return clean_text, metadata




def _extract_metadata(soup: BeautifulSoup) -> dict:
    meta = soup.find("metadatos")
    if not meta:
        return {}

    def text(tag: str) -> str:
        el = meta.find(tag)
        return el.get_text(strip=True) if el else ""

    return {
        "identificador": text("identificador"),
        "titulo": text("titulo"),
        "departamento": text("departamento"),
        "rango": text("rango"),
        "fecha_disposicion": text("fecha_disposicion"),
        "fecha_publicacion": text("fecha_publicacion"),
        "seccion": text("seccion"),
        "fecha_vigencia": text("fecha_vigencia"),
        "url_pdf": text("url_pdf"),
        "url_eli": text("url_eli"),
    }


# Block-level tags whose text we keep, in document order. Table rows are
# included because BOE tables carry key data (salary tables in convenios,
# tax rates, amounts, deadlines).
_BLOCK_TAGS = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr"]


def _table_row_text(tr: Tag) -> str:
    """Render a table row as 'cell1 | cell2 | ...', skipping empty cells."""
    cells = [
        c.get_text(separator=" ", strip=True) for c in tr.find_all(["td", "th"])
    ]
    return " | ".join(c for c in cells if c)


def _extract_text(soup: BeautifulSoup) -> str:
    """Extract and clean the regulatory text from the main <texto> block.

    The XML has two <texto> elements: a small one inside <referencias> and
    the main body. We want the one that is a direct child of <documento>.
    """
    documento = soup.find("documento")
    texto = None
    if documento:
        # Find direct child <texto> of <documento>
        texto = documento.find("texto", recursive=False)

    if not texto:
        # Fallback: pick the largest <texto> element
        candidates = soup.find_all("texto")
        if candidates:
            texto = max(candidates, key=lambda t: len(t.get_text()))

    if not texto:
        return soup.get_text(separator="\n", strip=True)

    # Remove footnotes and page markers if present
    for tag in texto.find_all(["pie", "img"]):
        tag.decompose()

    lines = []
    for el in texto.find_all(_BLOCK_TAGS):
        # Skip blocks nested inside another block we already capture
        # (e.g. <p> inside <li>, or <p> inside a table cell) to avoid
        # emitting the same text twice.
        if el.find_parent(_BLOCK_TAGS) is not None:
            continue
        if el.name == "tr":
            line = _table_row_text(el)
        else:
            line = el.get_text(separator=" ", strip=True)
        if line:
            lines.append(line)

    # Fallback if no block tags found — plain text
    if not lines:
        return texto.get_text(separator="\n", strip=True)

    return "\n".join(lines)
