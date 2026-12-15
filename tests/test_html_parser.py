"""Tests for ingestion.html_parser — these run the REAL parser (no mocks).

They exist so that a missing parser dependency (e.g. lxml) or a parsing
regression fails the test suite instead of failing silently in production,
where daily_run.py catches per-item exceptions.
"""

from pathlib import Path

from ingestion.html_parser import parse_item_xml

FIXTURES = Path(__file__).parent / "fixtures"


def _wrap(body: str) -> str:
    """Build a minimal BOE-like XML document around a <texto> body."""
    return f"""<?xml version="1.0" encoding="utf-8"?>
<documento>
  <metadatos>
    <identificador>BOE-A-2026-TEST</identificador>
    <titulo>Orden de prueba</titulo>
  </metadatos>
  <texto>{body}</texto>
</documento>"""


# ── Regression: real fixture parses end to end ────────────────────────────────

def test_real_fixture_parses_without_mocks():
    """Regression for issue #6: the parser must work with installed deps."""
    xml = (FIXTURES / "disposicion_sample.xml").read_text(encoding="utf-8")
    text, metadata = parse_item_xml(xml)

    assert metadata["identificador"].startswith("BOE-")
    assert len(text) > 1_000
    assert "Política Pesquera Común" in text


# ── Tables ────────────────────────────────────────────────────────────────────

def test_table_rows_are_kept():
    xml = _wrap("""
      <p>Se aprueban las siguientes tablas salariales:</p>
      <table>
        <tr><th>Categoría</th><th>Salario base</th></tr>
        <tr><td>Oficial de primera</td><td>1.450,00 €</td></tr>
        <tr><td>Ayudante</td><td></td><td>1.210,50 €</td></tr>
      </table>
    """)
    text, _ = parse_item_xml(xml)

    assert "Categoría | Salario base" in text
    assert "Oficial de primera | 1.450,00 €" in text
    # Empty cells are skipped, not rendered as '| |'
    assert "Ayudante | 1.210,50 €" in text


def test_paragraph_inside_table_cell_not_duplicated():
    xml = _wrap("""
      <table><tr><td><p>Importe máximo</p></td><td><p>3.000 €</p></td></tr></table>
    """)
    text, _ = parse_item_xml(xml)

    assert text.count("Importe máximo") == 1
    assert "Importe máximo | 3.000 €" in text


def test_paragraph_inside_list_item_not_duplicated():
    xml = _wrap("<ul><li><p>Plazo de solicitud: un mes.</p></li></ul>")
    text, _ = parse_item_xml(xml)

    assert text.count("Plazo de solicitud") == 1


def test_document_order_is_preserved():
    xml = _wrap("""
      <p>Primero.</p>
      <table><tr><td>Segundo</td></tr></table>
      <p>Tercero.</p>
    """)
    text, _ = parse_item_xml(xml)

    assert text.index("Primero") < text.index("Segundo") < text.index("Tercero")


def test_footnotes_are_removed():
    xml = _wrap("<p>Texto principal.</p><pie><p>Nota al pie.</p></pie>")
    text, _ = parse_item_xml(xml)

    assert "Texto principal." in text
    assert "Nota al pie." not in text
