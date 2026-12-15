"""CNAE-2025 code lookup: parses the official BOE XML and builds
a hierarchy so we can resolve any 4-digit clase code to its parent
grupo, división, and sección labels."""

from pathlib import Path

from bs4 import BeautifulSoup

# Default path to the CNAE XML shipped with this repo
_DEFAULT_XML = Path(__file__).resolve().parent.parent / "public" / "cnae-nodes.xml"


def parse_cnae_xml(file_path: str | Path = _DEFAULT_XML) -> tuple[dict, dict, dict]:
    """Parse the CNAE-2025 XML table and return three dicts:

    codes:    code  → label   ("55" → "Servicios de alojamiento")
    parents:  code  → parent  ("55.10" → "55.1", "55.1" → "55", "55" → "I")
    sections: letter → label  ("I" → "Hostelería")
    """
    with open(file_path, "r", encoding="utf-8") as f:
        soup = BeautifulSoup(f, "lxml")

    codes: dict[str, str] = {}
    parents: dict[str, str] = {}
    sections: dict[str, str] = {}

    current_section = ""
    current_division = ""
    current_grupo = ""

    for tr in soup.find_all("tr"):
        cells = tr.find_all("td")
        if len(cells) < 5:
            continue

        division = cells[0].text.strip()
        grupo = cells[1].text.strip()
        clase = cells[2].text.strip()
        titulo = cells[3].text.strip()

        if not division and not grupo and not clase:
            # Sección row — titulo is like "Sección I. Hostelería"
            # The letter is in the 5th column (NACE)
            letter = cells[4].text.strip()
            # Strip the "Sección X.\u2003" prefix to get the clean label
            # The XML uses em-space (\u2003) after the dot
            for sep in [".\u2003", ". "]:
                if sep in titulo:
                    label = titulo.split(sep, 1)[1]
                    break
            else:
                label = titulo
            sections[letter] = label
            current_section = letter

        elif division:
            codes[division] = titulo
            parents[division] = current_section
            current_division = division

        elif grupo:
            codes[grupo] = titulo
            parents[grupo] = current_division
            current_grupo = grupo

        elif clase:
            codes[clase] = titulo
            parents[clase] = current_grupo

    return codes, parents, sections


# ── Singleton: parse once, reuse everywhere ──────────────────────

_codes: dict[str, str] | None = None
_parents: dict[str, str] | None = None
_sections: dict[str, str] | None = None


def _ensure_loaded() -> None:
    global _codes, _parents, _sections
    if _codes is None:
        _codes, _parents, _sections = parse_cnae_xml()


def get_label(code: str) -> str | None:
    """Return the label for a CNAE code (any level), or None."""
    _ensure_loaded()
    assert _codes is not None and _sections is not None
    return _codes.get(code) or _sections.get(code)


def get_parent_chain(code: str) -> list[str]:
    """Walk up the hierarchy from a code and return all ancestor codes
    including the code itself.  E.g. '55.10' → ['55.10', '55.1', '55', 'I']."""
    _ensure_loaded()
    assert _parents is not None
    chain = [code]
    current = code
    while current in _parents:
        current = _parents[current]
        chain.append(current)
    return chain


def _normalize_code(code: str) -> str:
    """Convert CNAE codes to the dotted format used in the CNAE-2025 table.

    '5610' → '56.10', '561' → '56.1', '56' → '56', '56.10' → '56.10'.
    Section letters ('I') and unknown shapes are returned stripped/upper-cased.
    """
    code = code.strip()
    digits = code.replace(".", "")
    if digits.isdigit() and 2 <= len(digits) <= 4:
        return digits[:2] if len(digits) == 2 else f"{digits[:2]}.{digits[2:]}"
    return code.upper() if len(code) == 1 else code


def resolve_code(code: str) -> str | None:
    """Return the closest code that exists in the CNAE-2025 table, or None.

    Clients often carry CNAE-2009 codes (e.g. '5610', '4120') that no longer
    exist in CNAE-2025. Rather than losing the sector signal entirely, fall
    back to the nearest existing ancestor: clase '56.10' → grupo '56.1' →
    división '56'. Divisions are largely stable between the two versions.
    """
    normalized = _normalize_code(code)
    if not normalized:
        return None
    candidates = [normalized]
    digits = normalized.replace(".", "")
    if digits.isdigit():
        if len(digits) == 4:
            candidates += [f"{digits[:2]}.{digits[2]}", digits[:2]]
        elif len(digits) == 3:
            candidates.append(digits[:2])
    for candidate in candidates:
        if get_label(candidate) is not None:
            return candidate
    return None


def get_resolved_chain(code: str) -> list[str]:
    """Ancestor chain (codes) for the closest existing CNAE code, or []."""
    resolved = resolve_code(code)
    return get_parent_chain(resolved) if resolved else []


def get_all_labels(code: str) -> list[str]:
    """Return all labels from a code up to its sección.
    E.g. '55.10' → ['Hoteles y alojamientos similares', 'Alojamientos',
                     'Servicios de alojamiento', 'Hostelería'].
    Accepts dotted ('56.10') and undotted ('5610', '561', '56') formats.
    Codes missing from CNAE-2025 fall back to their closest existing parent."""
    return [label for c in get_resolved_chain(code) if (label := get_label(c))]
