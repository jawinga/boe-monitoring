-- Initial PostgreSQL schema for BOE monitoring
-- Run with: psql $DATABASE_URL -f db/migrations/001_initial_schema.sql
-- Idempotent: safe to run on a fresh database

CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- provides gen_random_uuid()

-- ---------------------------------------------------------------------------
-- gestorias
-- A gestoría is a Spanish accounting/admin firm that manages multiple clients.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gestorias (
    id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name                     TEXT        NOT NULL,
    contact_email            TEXT        NOT NULL,
    -- e.g. {"high_priority": ["labor"], "assign_labor": "ana@gestoría.es"}
    routing_rules            JSONB       NOT NULL DEFAULT '{}',
    -- e.g. {"email": true, "whatsapp": false, "digest_time": "08:00"}
    notification_preferences JSONB       NOT NULL DEFAULT '{}',
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- clients
-- Each gestoría manages a portfolio of clients (empresas / autónomos).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clients (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    gestoria_id         UUID        NOT NULL REFERENCES gestorias(id) ON DELETE CASCADE,
    cif                 TEXT        NOT NULL,
    name                TEXT        NOT NULL,
    -- Array of 4-digit CNAE codes, e.g. {"4711", "4719"}
    cnae_codes          TEXT[]      NOT NULL DEFAULT '{}',
    -- 'general' | 'simplificado' | 'modulos' | 'iva_caja' | etc.
    tax_regime          TEXT,
    -- 'SL' | 'SA' | 'autonomo' | 'asociacion' | 'cooperativa' | etc.
    entity_type         TEXT,
    provincia           TEXT,
    comunidad           TEXT,
    convenio_colectivo  TEXT,
    num_employees       INTEGER     NOT NULL DEFAULT 0,
    -- Regulations the client is already enrolled in / actively tracking
    active_regulations  TEXT[]      NOT NULL DEFAULT '{}',
    -- Catch-all for extra fields without schema changes
    metadata            JSONB       NOT NULL DEFAULT '{}',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- regulatory_items
-- One row per BOE/BORME disposición processed by the ingestion pipeline.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS regulatory_items (
    id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- 'BOE' | 'BORME' | 'BOCM'
    source                TEXT        NOT NULL,
    publication_date      DATE        NOT NULL,
    -- BOE section: 'I' | 'II' | 'III' | 'IV' | 'V'
    section               TEXT,
    department            TEXT,
    title                 TEXT        NOT NULL,
    full_text_url         TEXT,
    -- Cleaned plain text cached from the HTML disposición
    full_text             TEXT,
    -- Plain-language Spanish summary produced by Claude
    ai_summary            TEXT,
    -- e.g. {"4711", "construccion", "hosteleria"}
    affected_sectors      TEXT[]      NOT NULL DEFAULT '{}',
    -- e.g. {"SL", "autonomo", "todas"}
    affected_entity_types TEXT[]      NOT NULL DEFAULT '{}',
    -- e.g. {"nacional"} or {"Madrid", "Cataluña"}
    geographic_scope      TEXT[]      NOT NULL DEFAULT '{}',
    effective_date        DATE,
    -- Reference to modified legislation, e.g. "Ley 58/2003"
    modifies_law          TEXT,
    -- Compliance deadline if stated in the disposición
    deadline              DATE,
    -- Full JSON from the BOE API for this item, kept for debugging
    raw_api_response      JSONB,
    -- e.g. 'claude-sonnet-4-20250514' — track model used for extraction
    extraction_model      TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- matches
-- Output of the matching engine: a regulatory item that affects a client.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matches (
    id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    regulatory_item_id   UUID        NOT NULL REFERENCES regulatory_items(id),
    client_id            UUID        NOT NULL REFERENCES clients(id),
    -- 0.0 (low confidence) to 1.0 (certain)
    match_confidence     REAL,
    -- Plain Spanish explanation of the impact, written for the gestoría
    impact_summary       TEXT,
    required_action      TEXT,
    deadline             DATE,
    -- 'alta' | 'media' | 'baja' | 'informativa'
    priority             TEXT,
    -- Team member name or email the action is routed to
    assigned_to          TEXT,
    -- 'pendiente' | 'en_curso' | 'completada' | 'descartada'
    status               TEXT        NOT NULL DEFAULT 'pendiente',
    -- Free-text rating from the gestoría (Phase 3 feedback loop)
    gestoria_feedback    TEXT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Ingestion queries: fetch items by date or source
CREATE INDEX IF NOT EXISTS idx_regulatory_items_date
    ON regulatory_items(publication_date);

CREATE INDEX IF NOT EXISTS idx_regulatory_items_source
    ON regulatory_items(source);

-- Matching queries: look up clients belonging to a gestoría
CREATE INDEX IF NOT EXISTS idx_clients_gestoria
    ON clients(gestoria_id);

-- Coarse filter: GIN index for fast array overlap (cnae_codes && query_array)
CREATE INDEX IF NOT EXISTS idx_clients_cnae
    ON clients USING GIN(cnae_codes);

-- Dashboard queries: filter matches by status or client
CREATE INDEX IF NOT EXISTS idx_matches_status
    ON matches(status);

CREATE INDEX IF NOT EXISTS idx_matches_client
    ON matches(client_id);

CREATE INDEX IF NOT EXISTS idx_matches_regulatory
    ON matches(regulatory_item_id);
