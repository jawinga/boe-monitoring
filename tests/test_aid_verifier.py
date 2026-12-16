"""Tests for the adversarial ayudas verifier (fake LLMs only, no network)."""

import uuid
from datetime import date
from decimal import Decimal

import pytest

from db.models import Client
from ingestion.models import Convocatoria
from matching import aid_verifier as av
from matching.aid_verifier import (
    UNAVAILABLE_REASON,
    apply_guardrails,
    build_system_prompt,
    build_user_message,
    combine_verdicts,
    render_spanish_summary,
    verify_match,
)
from matching.models import AidMatch, CallRequirements, ExtractedRequirement, RequirementCheck, VerifierVerdict

GESTORIA = uuid.uuid4()


def _conv(**kw) -> Convocatoria:
    base = dict(
        codigo_bdns="941239",
        titulo="Ayudas digitalización pymes",
        presupuesto_total=Decimal("150000000"),
        fecha_fin_solicitud=date(2026, 12, 23),
        tipos_beneficiarios=["PYME"],
        sectores=[{"codigo": "62", "descripcion": "Programación informática"}],
        regiones=["ES - ESPAÑA "],
        descripcion_finalidad="Ayudas para digitalizar. Quedan excluidas las empresas en crisis.",
    )
    base.update(kw)
    return Convocatoria(**base)


def _client(**kw) -> Client:
    base = dict(
        id=uuid.uuid4(), gestoria_id=GESTORIA, cif="B12345678", name="Cliente Secreto SL",
        cnae_codes=["6201"], entity_type="SL", provincia="Madrid",
        comunidad="Comunidad de Madrid", num_employees=10,
        metadata={"tamano_pyme": "pequena", "facturacion_anual": 1_800_000},
    )
    base.update(kw)
    return Client(**base)


def _check(key="sector", status="cumple", **kw) -> RequirementCheck:
    base = dict(key=key, kind="otro", label=f"Requisito {key}", status=status, source="bdns")
    base.update(kw)
    return RequirementCheck(**base)


def _match(checks=None, **kw) -> AidMatch:
    base = dict(
        convocatoria_id="941239", client_id=uuid.uuid4(), gestoria_id=GESTORIA, fit_score=0.9,
        fit_reasons=["Sector: CNAE 6201 encaja con 62"], amount_display="150.000.000 €",
        deadline=date(2026, 12, 23),
        checks=checks if checks is not None else [_check("sector"), _check("territorio")],
    )
    base.update(kw)
    return AidMatch(**base)


def _reqs(complete=True, **kw) -> CallRequirements:
    return CallRequirements(codigo_bdns="941239", complete=complete, **kw)


class FakeLLM:
    def __init__(self, *outputs):
        self.outputs = list(outputs)
        self.calls: list[tuple[str, str, int, object]] = []

    def __call__(self, system, user, max_tokens, schema):
        self.calls.append((system, user, max_tokens, schema))
        out = self.outputs[min(len(self.calls) - 1, len(self.outputs) - 1)]
        if isinstance(out, Exception):
            raise out
        return out, {"input_tokens": 1, "output_tokens": 1, "model": "fake-model"}


def _out(verdict="confirma", reasons=("Todo cumple [sector]",), keys=(), missing=()):
    return {
        "verdict": verdict,
        "reasons": list(reasons),
        "contradicted_check_keys": list(keys),
        "missing_info": list(missing),
    }


def _verify(llm, match=None, requirements=None, **kw):
    return verify_match(
        _conv(), _client(), match or _match(), requirements or _reqs(), llm=llm, **kw
    )


# --- Guardrails ---------------------------------------------------------------

def test_confirma_kept_when_everything_cumple():
    v = _verify(FakeLLM(_out()))
    assert v.verdict == "confirma"
    assert v.model == "fake-model"


@pytest.mark.parametrize("status", ["desconocido", "no_cumple"])
def test_confirma_coerced_to_duda_when_any_check_not_cumple(status):
    match = _match([_check("sector"), _check("facturacion", status, needs_client_field="facturacion_anual")])
    v = _verify(FakeLLM(_out()), match=match)
    assert v.verdict == "duda"
    assert any("facturacion" in r for r in v.reasons)
    assert "facturacion_anual" in v.missing_info


def test_confirma_coerced_when_requirements_incomplete_or_missing():
    assert _verify(FakeLLM(_out()), requirements=_reqs(complete=False)).verdict == "duda"
    v = verify_match(_conv(), _client(), _match(), None, llm=FakeLLM(_out()))
    assert v.verdict == "duda"


def test_confirma_coerced_when_no_checks():
    assert _verify(FakeLLM(_out()), match=_match(checks=[])).verdict == "duda"


def test_confirma_with_contradicted_key_becomes_duda():
    v = _verify(FakeLLM(_out(keys=["sector"])))
    assert v.verdict == "duda"
    assert v.contradicted_check_keys == ["sector"]


def test_unknown_contradicted_keys_dropped_and_logged(monkeypatch):
    events = []
    monkeypatch.setattr(av.logger, "warning", lambda event, **kw: events.append((event, kw)))
    v = _verify(FakeLLM(_out("rechaza", ["Exclusión «x»"], keys=["sector", "inventada", "sector"])))
    assert v.verdict == "rechaza"
    assert v.contradicted_check_keys == ["sector"]
    assert ("verifier_unknown_check_key", {"key": "inventada"}) in events


def test_unknown_key_on_confirma_does_not_downgrade():
    # An invented key is dropped first, so it cannot count as a contradiction.
    assert _verify(FakeLLM(_out(keys=["inventada"]))).verdict == "confirma"


def test_reasons_trimmed_to_three_and_nonempty_for_duda():
    v = _verify(FakeLLM(_out("duda", ["a", "b", "c", "d", "e"])))
    assert v.reasons == ["a", "b", "c"]
    v = _verify(FakeLLM(_out("rechaza", [])))
    assert v.verdict == "rechaza" and v.reasons


def test_guardrails_never_upgrade():
    match = _match()
    v = apply_guardrails(VerifierVerdict(verdict="rechaza", reasons=["x"]), match, _reqs())
    assert v.verdict == "rechaza"
    assert apply_guardrails(v, match, _reqs()) == v  # idempotent


# --- Failure paths ------------------------------------------------------------

@pytest.mark.parametrize(
    "bad",
    [
        {},
        {"verdict": "quizas"},
        {"verdict": "confirma", "reasons": "texto"},
        {"verdict": None},
    ],
)
def test_invalid_output_falls_back_to_duda(bad):
    v = _verify(FakeLLM(bad))
    assert v.verdict == "duda"
    assert v.reasons == [UNAVAILABLE_REASON]


def test_exception_falls_back_to_duda_never_raises():
    v = _verify(FakeLLM(RuntimeError("boom")))
    assert v.verdict == "duda"
    assert v.reasons == [UNAVAILABLE_REASON]


def test_error_in_input_building_never_raises():
    class Boom:
        def __call__(self, *a):  # pragma: no cover - never reached
            raise AssertionError

    v = verify_match(None, None, None, None, llm=Boom())  # type: ignore[arg-type]
    assert v.verdict == "duda" and v.reasons == [UNAVAILABLE_REASON]


def test_default_llm_wraps_call_claude_json(monkeypatch):
    seen = {}

    def fake_call(system, user, max_tokens=1024, schema=None):
        seen.update(system=system, user=user, max_tokens=max_tokens, schema=schema)
        return _out("duda", ["x"]), {"model": "m"}

    monkeypatch.setattr(av, "call_claude_json", fake_call)
    v = verify_match(_conv(), _client(), _match(), _reqs())
    assert v.verdict == "duda" and v.model == "m"
    assert seen["schema"] is av.VerifierOutput


# --- Samples ------------------------------------------------------------------

def _vv(label, reasons=(), keys=(), missing=()):
    return VerifierVerdict(
        verdict=label, reasons=list(reasons), contradicted_check_keys=list(keys), missing_info=list(missing)
    )


@pytest.mark.parametrize(
    "labels,expected",
    [
        (["confirma", "confirma"], "confirma"),
        (["confirma", "duda"], "duda"),
        (["duda", "confirma"], "duda"),
        (["duda", "rechaza"], "rechaza"),
        (["rechaza", "confirma"], "rechaza"),
        (["confirma", "duda", "rechaza"], "rechaza"),
    ],
)
def test_combine_most_conservative(labels, expected):
    assert combine_verdicts([_vv(label, [f"r-{label}"]) for label in labels]).verdict == expected


def test_combine_merges_reasons_of_winners_and_unions_keys():
    out = combine_verdicts([
        _vv("duda", ["A"], keys=["k1"], missing=["m1"]),
        _vv("confirma", ["ok"], missing=["m2"]),
        _vv("duda", ["A", "B"], keys=["k2", "k1"]),
    ])
    assert out.verdict == "duda"
    assert out.reasons == ["A", "B"]
    assert out.contradicted_check_keys == ["k1", "k2"]
    assert out.missing_info == ["m1", "m2"]


def test_combine_empty_is_duda():
    assert combine_verdicts([]).verdict == "duda"


def test_two_samples_take_most_conservative_and_reverse_check_order():
    match = _match([_check("sector"), _check("territorio")])
    llm = FakeLLM(_out("confirma"), _out("duda", ["Dudoso [sector]"]))
    v = _verify(llm, match=match, samples=2)
    assert v.verdict == "duda"
    assert len(llm.calls) == 2
    first, second = llm.calls[0][1], llm.calls[1][1]
    assert first.index("[sector]") < first.index("[territorio]")
    assert second.index("[territorio]") < second.index("[sector]")


def test_failed_sample_counts_as_duda_in_combination():
    v = _verify(FakeLLM(_out("confirma"), RuntimeError("x")), samples=2)
    assert v.verdict == "duda"


def test_samples_never_return_confirma_when_one_rechaza():
    v = _verify(FakeLLM(_out("confirma"), _out("rechaza", ["Exclusión"])), samples=2)
    assert v.verdict == "rechaza"


# --- Prompt -------------------------------------------------------------------

def test_system_prompt_contains_skills_rules_schema_and_examples():
    p = build_system_prompt()
    for needle in [
        "ADVERSARIAL",
        "empresas ASOCIADAS",
        "300.000 €",
        "minimis",
        "AEAT",
        "empresa en crisis",
        "fecha_constitucion",
        "nuevas empresas",
        "producción primaria",
        "transporte",
        "carbón",
        "autónomo",
        "sin ánimo de lucro",
        "domicilio fiscal",
        "centro de trabajo",
        "por defecto es \"duda\"",
        "SOLO si TODAS las comprobaciones",
        "NUNCA inventes",
        "puntuaciones, porcentajes",
        "contradicted_check_keys",
        "missing_info",
        "confirma\" | \"duda\" | \"rechaza",
        "Ejemplo 1",
        "Ejemplo 2",
        "Ejemplo 3",
        "Ejemplo 4",
    ]:
        assert needle in p, needle
    # role comes before the output schema
    assert p.index("REVISOR INDEPENDIENTE") < p.index("ESQUEMA DE SALIDA") < p.index("Ejemplo 1")


def test_system_prompt_sent_to_llm():
    llm = FakeLLM(_out())
    _verify(llm)
    system, _, max_tokens, schema = llm.calls[0]
    assert "REVISOR INDEPENDIENTE" in system
    assert max_tokens > 0 and schema is av.VerifierOutput


def test_examples_are_valid_json_outputs():
    import json
    import re

    p = build_system_prompt()
    outs = re.findall(r"^Salida:\n(\{.*\})$", p, flags=re.M)
    assert len(outs) == 6
    verdicts = [av.VerifierOutput.model_validate(json.loads(o)).verdict for o in outs]
    assert verdicts == ["confirma", "duda", "rechaza", "duda", "duda", "duda"]


# --- Input builder ------------------------------------------------------------

def test_user_message_includes_unknowns_quotes_and_call_text():
    reqs = _reqs(
        requirements=[ExtractedRequirement(
            key="facturacion_max", kind="facturacion", label="Facturación < 10 M€",
            quote="volumen de negocio inferior a 10 millones", max_value=10_000_000, unit="EUR",
        )],
        exclusions=["Quedan excluidas las empresas en crisis"],
    )
    match = _match(
        [
            _check("sector"),
            _check("facturacion_max", "desconocido", kind="facturacion", source="bases",
                   evidence_quote="volumen de negocio inferior a 10 millones",
                   needs_client_field="facturacion_anual"),
        ],
        failed_requirements=["Cliente sin CNAE"],
    )
    client = _client(metadata={"tamano_pyme": "pequena", "extra_dato": {"a": 1}})
    msg = build_user_message(_conv(), client, match, reqs)
    assert "[facturacion_max] DESCONOCIDO" in msg
    assert "«volumen de negocio inferior a 10 millones»" in msg
    assert "dato a pedir al cliente: facturacion_anual" in msg
    assert "Quedan excluidas las empresas en crisis" in msg
    assert "desconocido: 1" in msg
    # unknown client metadata is explicit, known metadata is shown
    assert "facturacion_anual: no consta" in msg
    assert "de_minimis_usado_eur: no consta" in msg
    assert "tamano_pyme: pequena" in msg
    assert "extra_dato" in msg
    assert "<texto_convocatoria>" in msg and "Ayudas para digitalizar" in msg
    assert "NO es lo que recibiría el cliente" in msg and "150.000.000 €" in msg
    assert "Cliente sin CNAE" in msg


def test_user_message_omits_pii_and_score():
    msg = build_user_message(_conv(), _client(), _match(fit_score=0.87), _reqs())
    assert "Cliente Secreto" not in msg and "B12345678" not in msg
    assert "0.87" not in msg and "fit_score" not in msg


def test_user_message_flags_incomplete_requirements_and_deadline_verify():
    msg = build_user_message(_conv(), _client(), _match(deadline_verify=True), _reqs(complete=False))
    assert "NO (texto truncado o ausente)" in msg
    assert "calculado del texto: verificar" in msg
    assert "NO DISPONIBLES" in build_user_message(_conv(), _client(), _match(), None)


def test_user_message_truncates_long_text_head_and_tail():
    long = "INICIO " + "x" * 50_000 + " FINAL_PLAZOS"
    msg = build_user_message(_conv(descripcion_finalidad=long), _client(), _match(), _reqs(), max_text_chars=500)
    assert "INICIO" in msg and "FINAL_PLAZOS" in msg
    assert "texto truncado" in msg
    assert len(msg) < 5_000


# --- Summary ------------------------------------------------------------------

def test_render_spanish_summary():
    s = render_spanish_summary(_vv("rechaza", ["Excluye producción primaria."]))
    assert "incompatibilidad" in s and "producción primaria" in s
    s = render_spanish_summary(_vv("duda", ["x"], missing=["Facturación anual"]))
    assert "Facturación anual" in s and s.endswith(".")
    assert "gestor" in render_spanish_summary(_vv("confirma", ["ok"]))
    assert render_spanish_summary(_vv("duda")).endswith(".")
    for label in ("confirma", "duda", "rechaza"):
        out = render_spanish_summary(_vv(label, ["x"]))
        assert "%" not in out and "tienes derecho" not in out


def test_skills_state_current_de_minimis_rules():
    p = build_system_prompt()
    assert "cualquier período de 3 AÑOS" in p
    assert "50.000 €" in p and "30.000 €" in p
    assert "NO existe ya techo de 100.000" in p
    assert "Régimen jurídico" in p
