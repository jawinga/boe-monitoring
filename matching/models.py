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
