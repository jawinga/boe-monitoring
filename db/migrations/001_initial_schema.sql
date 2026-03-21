-- Initial PostgreSQL schema for BOE monitoring
-- Run with: psql $DATABASE_URL -f db/migrations/001_initial_schema.sql

-- ============================================================
-- Table: gestorias
-- Top-level tenant. Each gestoría subscribes to the service.
-- ============================================================
CREATE TABLE gestorias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    routing_rules JSONB DEFAULT '{}',
    notification_preferences JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- Table: clients
-- Belongs to a gestoría. Core input for the matching engine.
-- ============================================================
CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gestoria_id UUID NOT NULL REFERENCES gestorias(id) ON DELETE CASCADE,
    cif TEXT NOT NULL,
    name TEXT NOT NULL,
    cnae_codes TEXT[] DEFAULT '{}',
    tax_regime TEXT,                -- 'general', 'simplificado', 'modulos', etc.
    entity_type TEXT,               -- 'SL', 'SA', 'autonomo', 'asociacion', etc.
    provincia TEXT,
    comunidad TEXT,
    convenio_colectivo TEXT,
    num_employees INTEGER DEFAULT 0,
    active_regulations TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- Table: regulatory_items
-- One row per BOE/BORME item. Stores both raw and AI-extracted fields.
-- ============================================================
CREATE TABLE regulatory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identificador TEXT UNIQUE,
    source TEXT NOT NULL,                       -- 'BOE', 'BORME', 'BOCM'
    publication_date DATE NOT NULL,
    section TEXT,                               -- 'I', 'II', 'III', 'IV', 'V'
    department TEXT,
    title TEXT NOT NULL,
    full_text_url TEXT,
    full_text TEXT,                             -- cleaned HTML text
    ai_summary TEXT,
    affected_sectors TEXT[] DEFAULT '{}',
    affected_entity_types TEXT[] DEFAULT '{}',
    geographic_scope TEXT[] DEFAULT '{}',       -- ['nacional', 'Madrid', 'Andalucía'...]
    effective_date DATE,
    modifies_law TEXT,
    deadline DATE,
    raw_api_response JSONB,
    extraction_model TEXT,                      -- e.g. 'claude-sonnet-4-20250514'
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- Table: matches
-- Output of the matching engine. Links a regulatory_item to a client.
-- ============================================================
CREATE TABLE matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    regulatory_item_id UUID NOT NULL REFERENCES regulatory_items(id),
    client_id UUID NOT NULL REFERENCES clients(id),
    gestoria_id UUID NOT NULL REFERENCES gestorias(id),
    match_confidence REAL,                      -- 0.0 to 1.0
    impact_summary TEXT,                        -- plain Spanish, for the gestoría
    required_action TEXT,
    deadline DATE,
    priority TEXT,                              -- 'alta', 'media', 'baja', 'informativa'
    assigned_to TEXT,                           -- team member name/email
    status TEXT DEFAULT 'pendiente',            -- 'pendiente', 'en_curso', 'completada', 'descartada'
    gestoria_feedback TEXT,                     -- reserved for Phase 3 quality tuning loop
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT uq_matches_item_client UNIQUE (regulatory_item_id, client_id)
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX idx_regulatory_items_date     ON regulatory_items(publication_date);
CREATE INDEX idx_regulatory_items_source   ON regulatory_items(source);
CREATE INDEX idx_clients_gestoria          ON clients(gestoria_id);
CREATE INDEX idx_clients_cnae              ON clients USING GIN(cnae_codes);
CREATE UNIQUE INDEX idx_matches_unique_pair ON matches(regulatory_item_id, client_id);
CREATE INDEX idx_matches_status            ON matches(status);
CREATE INDEX idx_matches_client            ON matches(client_id);
CREATE INDEX idx_matches_regulatory        ON matches(regulatory_item_id);
