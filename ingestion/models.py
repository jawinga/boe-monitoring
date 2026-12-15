"""Pydantic models for BOE API responses and regulatory items."""

from datetime import date
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from lib.dates import parse_flexible_date


# --- BOE API Response Models ---

class BOEItemURL(BaseModel):
    texto: str = ""
    szBytes: str = ""
    szKBytes: str = ""
    pagina_inicial: str = ""
    pagina_final: str = ""


class BOEItem(BaseModel):
    identificador: str
    titulo: str
    url_html: str = ""
    url_xml: str = ""
    url_pdf: BOEItemURL | None = None
    seccion_codigo: str = ""
    departamento: str = ""


class BOESumario(BaseModel):
    fecha_publicacion: str
    items: list[BOEItem] = Field(default_factory=list)


# --- Claude Extraction Output ---

class ExtractionResult(BaseModel):
    summary: str
    affected_sectors: list[str] = Field(default_factory=list)
    affected_entity_types: list[str] = Field(default_factory=list)
    geographic_scope: list[str] = Field(default_factory=list)
    effective_date: date | None = None
    modifies_law: str | None = None
    deadline: date | None = None
    relevance_tags: list[str] = Field(default_factory=list)
    convenios_colectivos: list[str] = Field(default_factory=list)

    # False for items with no general effect on businesses (an individual
    # grant, a single company's authorisation, a university syllabus...).
    # Such items are stored but skipped by the matching engine.
    relevant_for_businesses: bool = True

    @field_validator("effective_date", "deadline", mode="before")
    @classmethod
    def parse_optional_date(cls, v: Any) -> date | None:
        # Accepts YYYY-MM-DD, DD/MM/YYYY, YYYYMMDD...; raises on garbage so the
        # Claude client's correction turn can fix it instead of losing the date.
        return parse_flexible_date(v)




# --- Full Regulatory Item (for DB storage) ---

class RegulatoryItem(BaseModel):
    id: UUID | None = None
    source: str = "BOE"
    publication_date: date
    section: str
    department: str
    title: str
    full_text_url: str = ""
    full_text: str = ""
    identificador: str

    # Claude-extracted fields
    ai_summary: str = ""
    affected_sectors: list[str] = Field(default_factory=list)
    affected_entity_types: list[str] = Field(default_factory=list)
    geographic_scope: list[str] = Field(default_factory=list)
    effective_date: date | None = None
    modifies_law: str | None = None
    deadline: date | None = None
    convenios_colectivos: list[str] = Field(default_factory=list)
    relevant_for_businesses: bool = True
    extraction_model: str = ""
