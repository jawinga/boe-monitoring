"""DB-layer Pydantic models for tables not owned by a specific domain."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class Gestoria(BaseModel):
    id: UUID | None = None
    name: str
    contact_email: str
    routing_rules: dict = Field(default_factory=dict)
    notification_preferences: dict = Field(default_factory=dict)
    created_at: datetime | None = None
    updated_at: datetime | None = None


class Client(BaseModel):
    id: UUID | None = None
    gestoria_id: UUID
    cif: str
    name: str
    cnae_codes: list[str] = Field(default_factory=list)
    tax_regime: str | None = None          # 'general', 'simplificado', 'modulos', etc.
    entity_type: str | None = None         # 'SL', 'SA', 'autonomo', 'asociacion', etc.
    provincia: str | None = None
    comunidad: str | None = None
    convenio_colectivo: str | None = None
    num_employees: int = 0
    active_regulations: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)
    created_at: datetime | None = None
    updated_at: datetime | None = None
