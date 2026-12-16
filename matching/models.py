"""Pydantic models for matches/actions."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from lib.dates import parse_flexible_date


Priority = Literal["alta", "media", "baja", "informativa"]
MatchStatus = Literal["pendiente", "en_curso", "completada", "descartada"]


# --- Claude Impact Analysis Output ---

class ImpactAnalysisResult(BaseModel):
    """Structured output from Claude fine-grained impact analysis."""

    is_affected: bool
    confidence: float = Field(ge=0.0, le=1.0)
    specific_obligation: str | None = None
    required_action: str | None = None
    deadline: date | None = None
    non_compliance_risk: str | None = None
    priority: Priority | None = None
    impact_summary: str = ""

    @field_validator("confidence", mode="before")
    @classmethod
    def clamp_confidence(cls, v: object) -> float:
        # ValueError (not TypeError) so a null/garbage value becomes a normal
        # validation error that the Claude client can ask to correct.
        try:
            return max(0.0, min(1.0, float(v)))  # type: ignore[arg-type]
        except (TypeError, ValueError):
            raise ValueError(f"confidence must be a number between 0 and 1, got {v!r}")

    @field_validator("deadline", mode="before")
    @classmethod
    def parse_optional_date(cls, v: object) -> date | None:
        # Accepts YYYY-MM-DD, DD/MM/YYYY, YYYYMMDD...; raises on garbage so the
        # Claude client's correction turn can fix it instead of losing the date.
        return parse_flexible_date(v)


# --- Match record (mirrors the DB matches table) ---

class Match(BaseModel):
    """A confirmed match between a regulatory item and a client."""

    id: UUID | None = None
    regulatory_item_id: UUID
    client_id: UUID
    gestoria_id: UUID
    match_confidence: float = Field(ge=0.0, le=1.0)
    impact_summary: str = ""
    required_action: str | None = None
    deadline: date | None = None
    priority: Priority | None = None
    assigned_to: str | None = None
    status: MatchStatus = "pendiente"
    gestoria_feedback: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


# --- Action item (derived from a Match, for digest/routing) ---

class ActionItem(BaseModel):
    """A concrete task to be routed to a gestoría team member."""

    match_id: UUID | None = None
    client_id: UUID
    client_name: str
    client_cif: str
    regulatory_title: str
    impact_summary: str
    required_action: str
    deadline: date | None = None
    priority: Priority | None = None
    assigned_to: str | None = None


# --- Coarse filter candidate ---

class MatchCandidate(BaseModel):
    """Output of the coarse filter — passed to fine-grained impact analysis."""

    regulatory_item_id: UUID
    client_id: UUID
    coarse_score: float = Field(ge=0.0, le=1.0, default=0.0)
    overlap_reasons: list[str] = Field(default_factory=list)


# --- Ayudas finder (deterministic, no LLM) ---

class AidMatch(BaseModel):
    """A (convocatoria, client) pair worth a phone call.

    amount_display and deadline come only from the BDNS record; a deadline
    parsed from the extract text sets deadline_verify=True.
    """

    convocatoria_id: str
    client_id: UUID
    gestoria_id: UUID
    fit_score: float = Field(ge=0.0, le=1.0)
    fit_reasons: list[str] = Field(default_factory=list)
    failed_requirements: list[str] = Field(default_factory=list)
    amount_display: str
    deadline: date
    deadline_verify: bool = False
    # --- Confidence model (see docs/ayudas-contract.md) ---
    # fit_score is kept ONLY for sorting; the product never shows it as a percentage.
    tier: "AidTier" = "por_verificar"
    checks: list["RequirementCheck"] = Field(default_factory=list)
    presupuesto_total_display: str | None = None      # total budget of the CALL, never "what the client gets"
    max_per_beneficiary_display: str | None = None    # only when backed by a verified quote
    max_per_beneficiary_quote: str | None = None
    verifier_verdict: "VerifierVerdict | None" = None


# --- Ayudas: confidence model -------------------------------------------------
# Single source of truth shared by the filter, the LLM requirement extractor,
# the LLM verifier, the eval harness and the dashboard. See docs/ayudas-contract.md.

AidTier = Literal["compatible", "por_verificar", "descartada"]
CheckStatus = Literal["cumple", "no_cumple", "desconocido"]
CheckSource = Literal["bdns", "bases", "perfil"]
CheckKind = Literal[
    "sector", "territorio", "beneficiario", "plazo", "tamano", "facturacion",
    "antiguedad", "inversion_minima", "deudas_aeat_ss", "de_minimis",
    "proyecto_financiable", "otro",
]


class RequirementCheck(BaseModel):
    """One checkable requirement and the result of checking it for one client.

    A check is shown to the gestor as a tick (cumple), a cross (no_cumple) or a
    question mark (desconocido). `evidence_quote` is a verbatim excerpt of the
    source text (BDNS record, BOE extract or bases) and is mandatory whenever
    source == "bases"; the code verifies it really occurs in the source.
    """

    key: str                                  # stable id, e.g. "facturacion_max"
    kind: CheckKind
    label: str                                # Spanish, plain, e.g. "Facturación anual inferior a 10 M€"
    status: CheckStatus
    source: CheckSource
    evidence_quote: str | None = None
    client_value: str | None = None           # what we know about the client, e.g. "2,3 M€"
    needs_client_field: str | None = None     # clients.metadata key to ask for when desconocido


VerifierVerdictLabel = Literal["confirma", "duda", "rechaza"]


class VerifierVerdict(BaseModel):
    """Independent LLM audit of a deterministic match (adversarial reviewer)."""

    verdict: VerifierVerdictLabel
    reasons: list[str] = Field(default_factory=list)       # Spanish, short
    contradicted_check_keys: list[str] = Field(default_factory=list)
    missing_info: list[str] = Field(default_factory=list)  # what to verify before calling the client
    model: str | None = None


class ExtractedRequirement(BaseModel):
    """A requirement the LLM found in the call text. Never trusted without its quote."""

    key: str
    kind: CheckKind
    label: str
    quote: str                                # verbatim, must occur in the source text
    # Machine-checkable thresholds (any may be None):
    min_value: float | None = None
    max_value: float | None = None
    unit: str | None = None                   # "EUR", "anos", "empleados", "porcentaje"
    needs_client_field: str | None = None


class CallRequirements(BaseModel):
    """Structured requirements of one convocatoria, extracted by the LLM and
    quote-verified. Stored in convocatorias.requirements (JSONB)."""

    codigo_bdns: str
    requirements: list[ExtractedRequirement] = Field(default_factory=list)
    max_per_beneficiary_eur: float | None = None
    max_per_beneficiary_quote: str | None = None
    intensity_pct: float | None = None
    intensity_quote: str | None = None
    exclusions: list[str] = Field(default_factory=list)    # verbatim quotes
    # Legal regime (rgec | minimis_general | minimis_agricola | minimis_pesca | minimis_sieg | arbe |
    # ayuda_nacional). None = the text does not say; the verifier then answers "duda".
    legal_basis: str | None = None
    legal_basis_quote: str | None = None
    source_hash: str | None = None            # sha256 of the source text; re-extract when it changes
    model: str | None = None
    complete: bool = False                    # False = text was truncated/missing; treat every check as unknown


AidMatch.model_rebuild()
