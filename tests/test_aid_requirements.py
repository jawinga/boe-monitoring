"""Tests for the aid-requirements extraction harness. No network, no real LLM."""

from pathlib import Path

import pytest

from ingestion.aid_requirements import (
    build_system_prompt,
    build_user_message,
    extract_requirements,
    extract_requirements_cached,
    hash_source,
    is_cache_hit,
    normalize_text,
    numbers_in_text,
    quotes_overlap,
    value_in_quote,
    verify_quote,
)
from ingestion.models import Convocatoria
from matching.models import CallRequirements

FIX = Path(__file__).parent / "fixtures" / "aid_texts"
DIGITAL = (FIX / "extracto_digitalizacion_pyme.txt").read_text(encoding="utf-8")
REMITE = (FIX / "extracto_remite_bases.txt").read_text(encoding="utf-8")
BASES = (FIX / "bases_i_mas_d_facturacion.txt").read_text(encoding="utf-8")


def conv(codigo: str = "941300") -> Convocatoria:
    return Convocatoria(codigo_bdns=codigo, titulo="Subvenciones digitalización pymes",
                        tipos_beneficiarios=["PYME"])


def req(key, kind, quote, **kw):
    return {"key": key, "kind": kind, "label": key, "quote": quote, **kw}


Q_ANTIG = "constituidas con una antelación mínima de dos años a la fecha de presentación de la solicitud"
Q_TAMANO = "Podrán ser beneficiarias las pequeñas y medianas empresas"
Q_MAX = "con un máximo de 1.500.000 euros por beneficiario"
Q_PCT = "hasta el 50 % de los gastos subvencionables"
Q_INV = "presupuesto financiable mínimo de 6.000 euros"
Q_EXCL = "No podrán obtener la condición de beneficiarias las empresas dedicadas a la pesca y la acuicultura"


def good_output(**over):
    out = {
        "requirements": [
            req("tamano_pyme", "tamano", Q_TAMANO),
            req("antiguedad_min", "antiguedad", Q_ANTIG, min_value=2, unit="anos"),
            req("inversion_min", "inversion_minima", Q_INV, min_value=6000, unit="EUR"),
        ],
        "max_per_beneficiary_eur": 1500000,
        "max_per_beneficiary_quote": Q_MAX,
        "intensity_pct": 50,
        "intensity_quote": Q_PCT,
        "exclusions": [Q_EXCL],
        "text_is_partial": False,
    }
    out.update(over)
    return out


class FakeLLM:
    def __init__(self, *outputs, model="fake-model"):
        self.outputs = list(outputs)
        self.calls: list[tuple[str, str]] = []
        self.model = model

    def __call__(self, system, user, max_tokens, schema):
        self.calls.append((system, user))
        out = self.outputs[min(len(self.calls) - 1, len(self.outputs) - 1)]
        if isinstance(out, Exception):
            raise out
        return out, {"model": self.model}


# ── verify_quote ────────────────────────────────────────────────

def test_verbatim_quote_verifies():
    assert verify_quote(Q_MAX, DIGITAL)


def test_quote_insensitive_to_case_accents_and_whitespace():
    assert verify_quote("CON UN MAXIMO   DE 1.500.000 EUROS\npor beneficiario", DIGITAL)


def test_quote_across_line_break_in_source():
    # "la\ncelebración" style break inside the source sentence
    assert verify_quote("estén constituidas con una antelación mínima de dos años", DIGITAL)


def test_hyphenated_word_split_across_lines():
    # source has "defini-\nción" and "constitui-\ndas"
    assert verify_quote("de acuerdo con la definición del anexo I", DIGITAL)
    assert verify_quote("estén constituidas con una antelación mínima", DIGITAL)


def test_number_format_must_match_up_to_separators():
    assert verify_quote("máximo de 1.500.000 euros", DIGITAL)
    assert verify_quote("máximo de 1 500 000 euros", DIGITAL)      # spacing/punctuation tolerant
    assert not verify_quote("con un máximo de 1.600.000 euros por beneficiario", DIGITAL)


def test_paraphrase_rejected():
    assert not verify_quote("Solo pueden pedirla las pymes con más de dos años", DIGITAL)


def test_short_or_empty_quote_rejected():
    assert not verify_quote("pymes", DIGITAL)
    assert not verify_quote("", DIGITAL)
    assert not verify_quote(None, DIGITAL)
    assert not verify_quote(Q_MAX, "")


def test_ellipsis_quote_rejected():
    assert not verify_quote("Podrán ser beneficiarias [...] constituidas con una antelación", DIGITAL)
    assert not verify_quote("Podrán ser beneficiarias... las pequeñas", DIGITAL)


def test_typographic_quotes_and_dashes_normalised():
    src = "El plazo será de «veinte días hábiles» — contados desde el día siguiente."
    assert verify_quote('"veinte días hábiles" - contados desde el día siguiente', src)


def test_normalize_text_basics():
    assert normalize_text("  Año\n  Nuevo ") == "ano nuevo"


# ── numbers ────────────────────────────────────────────────────

@pytest.mark.parametrize("value,quote,expected", [
    (1500000, "máximo de 1.500.000 euros", True),
    (50000, "hasta 50.000 euros", True),
    (50000, "hasta 50 000 euros", True),
    (50000, "hasta 50000 euros", True),
    (50000, "hasta 50 mil euros", True),
    (1500000, "hasta 1,5 millones de euros", True),
    (12000000, "12.000.000 de euros", True),
    (50000000, "50 millones de euros", True),
    (1000000, "un millón de euros", False),  # accent folded: 'millon' handled below
    (2, "mínima de dos años", True),
    (50, "hasta el 50 % de los gastos", True),
    (50.5, "hasta el 50,5 % de", True),
    (5000, "hasta 50.000 euros", False),
    (500000, "hasta 50.000 euros", False),
    (300000, "no consta ninguna cifra", False),
])
def test_value_in_quote(value, quote, expected):
    if quote == "un millón de euros":
        expected = True
    assert value_in_quote(value, quote) is expected


def test_numbers_in_text_thousand_vs_decimal():
    assert 1500.0 in numbers_in_text("1.500 euros")
    assert 1.5 in numbers_in_text("1.5 puntos") or 1.5 in numbers_in_text("1,5 puntos")


# ── quotes_overlap ──────────────────────────────────────────────

def test_quotes_overlap():
    assert quotes_overlap(Q_MAX, "máximo de 1.500.000 euros por beneficiario")
    assert quotes_overlap("Una cosa distinta sobre otra materia", "Una cosa distinta sobre otra materia.")
    assert not quotes_overlap(Q_MAX, Q_ANTIG)


# ── extract_requirements ────────────────────────────────────────

def test_happy_path_single_run():
    llm = FakeLLM(good_output())
    res = extract_requirements(conv(), DIGITAL, llm, consensus=False)
    assert len(llm.calls) == 1
    assert [r.key for r in res.requirements] == ["tamano_pyme", "antiguedad_min", "inversion_min"]
    assert res.max_per_beneficiary_eur == 1500000
    assert res.max_per_beneficiary_quote == Q_MAX
    assert res.intensity_pct == 50
    assert res.exclusions == [Q_EXCL]
    assert res.complete is True
    assert res.source_hash == hash_source(DIGITAL)
    assert res.model == "fake-model"
    by_key = {r.key: r for r in res.requirements}
    assert by_key["tamano_pyme"].needs_client_field == "tamano_pyme"
    assert by_key["antiguedad_min"].needs_client_field == "fecha_constitucion"
    assert by_key["inversion_min"].needs_client_field is None


def test_needs_client_field_is_forced_by_kind():
    out = good_output(requirements=[req("t", "tamano", Q_TAMANO, needs_client_field="inventado")])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert res.requirements[0].needs_client_field == "tamano_pyme"


def test_hallucinated_quote_dropped():
    out = good_output(requirements=[
        req("tamano_pyme", "tamano", Q_TAMANO),
        req("facturacion_max", "facturacion",
            "volumen de negocios anual no superior a 10 millones de euros", max_value=10_000_000, unit="EUR"),
    ])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert [r.key for r in res.requirements] == ["tamano_pyme"]


def test_requirement_number_not_in_quote_dropped():
    out = good_output(requirements=[
        req("antiguedad_min", "antiguedad", Q_ANTIG, min_value=3, unit="anos"),  # quote says dos
        req("inversion_min", "inversion_minima", Q_INV, min_value=6000, unit="EUR"),
    ])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert [r.key for r in res.requirements] == ["inversion_min"]


def test_max_per_beneficiary_dropped_when_quote_fails():
    out = good_output(max_per_beneficiary_quote="con un máximo de 1.500.000 euros por empresa grande")
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert res.max_per_beneficiary_eur is None and res.max_per_beneficiary_quote is None
    assert res.intensity_pct == 50  # independent


def test_max_per_beneficiary_dropped_when_number_not_in_quote():
    # Quote is real but the LLM "computed" a different figure (e.g. from the 12 M€ budget).
    out = good_output(max_per_beneficiary_eur=1_200_000)
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert res.max_per_beneficiary_eur is None and res.max_per_beneficiary_quote is None


def test_total_budget_as_max_per_beneficiary_dropped():
    out = good_output(max_per_beneficiary_eur=12_000_000,
                      max_per_beneficiary_quote="El crédito total asignado a esta convocatoria es de 12.000.000 de euros")
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    # Quote and number are consistent, but it is the call's total budget: the code guard drops it.
    assert res.max_per_beneficiary_eur is None and res.max_per_beneficiary_quote is None


def test_intensity_out_of_range_or_unquoted_dropped():
    res = extract_requirements(conv(), DIGITAL, FakeLLM(good_output(intensity_pct=150)), consensus=False)
    assert res.intensity_pct is None
    res = extract_requirements(conv(), DIGITAL, FakeLLM(good_output(intensity_pct=60)), consensus=False)
    assert res.intensity_pct is None and res.intensity_quote is None


def test_exclusion_with_fake_quote_dropped():
    out = good_output(exclusions=[Q_EXCL, "Quedan excluidas las empresas del sector turístico en Canarias"])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert res.exclusions == [Q_EXCL]


def test_invalid_item_dropped_others_kept():
    out = good_output(requirements=[{"key": "x", "kind": "no_existe", "label": "x", "quote": Q_TAMANO},
                                    req("tamano_pyme", "tamano", Q_TAMANO)])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert [r.key for r in res.requirements] == ["tamano_pyme"]


def test_duplicate_keys_keep_first():
    out = good_output(requirements=[req("a", "tamano", Q_TAMANO), req("A", "otro", Q_INV)])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert len(res.requirements) == 1 and res.requirements[0].kind == "tamano"


def test_drops_are_logged(capsys):
    out = good_output(requirements=[req("x", "otro", "una frase que no aparece en ninguna parte")])
    extract_requirements(conv(), DIGITAL, FakeLLM(out), consensus=False)
    assert "quote_not_in_source" in capsys.readouterr().out


# ── partial / truncated / empty ─────────────────────────────────

def test_empty_source_incomplete_and_no_llm_call():
    llm = FakeLLM(good_output())
    for text in ("", "   \n "):
        res = extract_requirements(conv(), text, llm)
        assert res.complete is False and res.requirements == []
    assert llm.calls == []


def test_truncated_source_incomplete():
    long_text = DIGITAL + ("\nRelleno de articulado. " * 400)
    llm = FakeLLM(good_output())
    res = extract_requirements(conv(), long_text, llm, consensus=False, max_chars=3000)
    assert res.complete is False
    assert "[...texto truncado...]" in llm.calls[0][1]
    assert res.source_hash == hash_source(long_text)
    assert len(res.requirements) == 3  # quotes in head/tail still verified


def test_quote_from_omitted_middle_not_verifiable_when_truncated():
    middle = "El solicitante deberá acreditar una plantilla mínima de cinco empleados en España."
    long_text = DIGITAL + ("\nRelleno. " * 2000) + middle + ("\nRelleno. " * 2000) + "\nFin."
    out = good_output(requirements=[req("plantilla", "otro", middle)])
    res = extract_requirements(conv(), long_text, FakeLLM(out), consensus=False, max_chars=3000)
    assert res.requirements == [] and res.complete is False


def test_llm_text_is_partial_flag_makes_incomplete():
    out = {"requirements": [], "text_is_partial": True}
    res = extract_requirements(conv("123456"), REMITE, FakeLLM(out), consensus=False)
    assert res.complete is False and res.requirements == []


def test_second_document_bases():
    out = {
        "requirements": [req("facturacion_max", "facturacion",
                             "no superen un volumen de negocios anual de 50 millones de euros",
                             max_value=50_000_000, unit="EUR")],
        "max_per_beneficiary_eur": 300000,
        "max_per_beneficiary_quote": "La cuantía máxima por proyecto será de 300.000 euros",
    }
    res = extract_requirements(conv(), BASES, FakeLLM(out), consensus=False)
    assert res.requirements[0].needs_client_field == "facturacion_anual"
    # "por proyecto" is not "por beneficiario": the code guard drops it instead of showing it as the client's maximum
    assert res.max_per_beneficiary_eur is None and res.max_per_beneficiary_quote is None
    assert res.complete is True


# ── consensus ───────────────────────────────────────────────────

def test_consensus_keeps_agreed_and_drops_disagreed():
    a = good_output()
    b = good_output(
        requirements=[
            req("tamano_pyme", "tamano", Q_TAMANO),
            req("inversion_min", "inversion_minima", Q_INV, min_value=6000, unit="EUR"),
            req("exclusion_pesca", "otro", Q_EXCL),   # only in B
        ],
        exclusions=[],
        intensity_pct=None, intensity_quote=None,
    )
    llm = FakeLLM(a, b)
    res = extract_requirements(conv(), DIGITAL, llm, consensus=True)
    assert len(llm.calls) == 2
    assert [r.key for r in res.requirements] == ["tamano_pyme", "inversion_min"]  # antiguedad only in A
    assert res.intensity_pct is None            # only A had it
    assert res.exclusions == []                 # B had none
    assert res.max_per_beneficiary_eur == 1500000


def test_consensus_value_disagreement_drops_requirement():
    a = good_output()
    b = good_output(requirements=[
        req("tamano_pyme", "tamano", Q_TAMANO),
        req("antiguedad_min", "antiguedad", Q_ANTIG, min_value=2, unit="anos"),
        req("inversion_min", "inversion_minima", Q_INV + " ", min_value=6000, unit="EUR"),
    ])
    b["requirements"][1]["max_value"] = 2  # B reads it as max too
    res = extract_requirements(conv(), DIGITAL, FakeLLM(a, b), consensus=True)
    assert "antiguedad_min" not in [r.key for r in res.requirements]


def test_consensus_max_per_beneficiary_disagreement_dropped():
    a = good_output()
    b = good_output(max_per_beneficiary_eur=None, max_per_beneficiary_quote=None)
    res = extract_requirements(conv(), DIGITAL, FakeLLM(a, b), consensus=True)
    assert res.max_per_beneficiary_eur is None and res.max_per_beneficiary_quote is None


def test_consensus_matches_by_overlap_even_if_keys_differ():
    a = good_output(requirements=[req("tamano_pyme", "tamano", Q_TAMANO)])
    b = good_output(requirements=[req("pyme", "tamano", "las pequeñas y medianas empresas, de acuerdo con la definición del anexo I")])
    res = extract_requirements(conv(), DIGITAL, FakeLLM(a, b), consensus=True)
    assert [r.key for r in res.requirements] == ["tamano_pyme"]


def test_consensus_one_run_failing_returns_incomplete_empty():
    res = extract_requirements(conv(), DIGITAL, FakeLLM(good_output(), RuntimeError("boom")))
    assert res.complete is False and res.requirements == []
    assert res.source_hash is None  # so the CLI retries


def test_consensus_partial_in_either_run_is_incomplete():
    res = extract_requirements(conv(), DIGITAL,
                               FakeLLM(good_output(), good_output(text_is_partial=True)))
    assert res.complete is False
    assert len(res.requirements) == 3


def test_consensus_off_makes_one_call():
    llm = FakeLLM(good_output())
    extract_requirements(conv(), DIGITAL, llm, consensus=False)
    assert len(llm.calls) == 1


def test_variants_differ_in_order():
    llm = FakeLLM(good_output())
    extract_requirements(conv(), DIGITAL, llm, consensus=True)
    (sys_a, user_a), (sys_b, user_b) = llm.calls
    assert sys_a != sys_b and user_a != user_b
    assert sorted(sys_a.split()) == sorted(sys_b.split())  # same content, different order


# ── failures ────────────────────────────────────────────────────

@pytest.mark.parametrize("bad", [
    RuntimeError("API down"),
    {"requirements": "not a list"},
    {"requirements": [], "text_is_partial": "quizá"},
])
def test_llm_failure_never_raises(bad):
    res = extract_requirements(conv(), DIGITAL, FakeLLM(bad), consensus=False)
    assert isinstance(res, CallRequirements)
    assert res.complete is False and res.requirements == []
    assert res.codigo_bdns == "941300"


# ── cache ───────────────────────────────────────────────────────

def test_cache_hit_skips_llm():
    llm = FakeLLM(good_output())
    first, reused = extract_requirements_cached(conv(), DIGITAL, None, llm, consensus=False)
    assert not reused and len(llm.calls) == 1
    again, reused = extract_requirements_cached(conv(), DIGITAL, first, llm, consensus=False)
    assert reused and again is first and len(llm.calls) == 1


def test_cache_miss_when_text_changes_or_forced():
    llm = FakeLLM(good_output())
    first, _ = extract_requirements_cached(conv(), DIGITAL, None, llm, consensus=False)
    assert not is_cache_hit(first, DIGITAL + " cambio")
    _, reused = extract_requirements_cached(conv(), DIGITAL + " cambio", first, llm, consensus=False)
    assert not reused
    _, reused = extract_requirements_cached(conv(), DIGITAL, first, llm, consensus=False, force=True)
    assert not reused


def test_failed_result_is_not_a_cache_hit():
    failed = extract_requirements(conv(), DIGITAL, FakeLLM(RuntimeError("x")), consensus=False)
    assert not is_cache_hit(failed, DIGITAL)


# ── prompt structure ────────────────────────────────────────────

def test_system_prompt_has_all_skills_examples_and_rules():
    system = build_system_prompt("A")
    assert "{{" not in system
    for family in ("tamano", "facturacion", "antiguedad", "inversion_minima", "deudas_aeat_ss",
                   "de_minimis", "proyecto_financiable", "exclusiones", "importe maximo"):
        assert f"FAMILIA {family}" in system or family in system
    assert "2023/2831" in system and "300.000" in system
    assert "Recomendación 2003/361" in system and "art. 13" in system
    assert system.count("EJEMPLO ") == 3
    assert "CITA LITERAL" in system and "NO INVENTES" in system and "TEXTO PARCIAL" in system
    assert "NUNCA infieras importes" in system


def test_user_message_wraps_text_and_context():
    msg = build_user_message(conv(), "TEXTO X")
    assert "<texto_convocatoria>\nTEXTO X\n</texto_convocatoria>" in msg
    assert "<datos_bdns>" in msg and "PYME" in msg
