"""Pydantic models for BOE API responses and regulatory items."""

from datetime import date
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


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

    @field_validator("effective_date", "deadline", mode="before")
    @classmethod
    def parse_optional_date(cls, v: Any) -> date | None:
        if not v or v == "null":
            return None
        if isinstance(v, date):
            return v
        try:
            from datetime import datetime
            return datetime.strptime(str(v), "%Y-%m-%d").date()
        except ValueError:
            return None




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
    extraction_model: str = ""
