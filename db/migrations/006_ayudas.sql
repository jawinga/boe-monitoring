-- Ayudas finder: BDNS convocatorias, BOE V-B extracts and per-client aid matches.
-- Kept apart from regulatory_items/matches so the regulatory path stays clean.

-- ============================================================
-- convocatorias: one row per BDNS call (key = codigoBDNS).
-- Amount and deadline come ONLY from BDNS structured fields, except
-- fecha_fin_calculada, which is parsed from the BOE extract text and is
-- always flagged "verify".
-- ============================================================
CREATE TABLE IF NOT EXISTS convocatorias (
    codigo_bdns TEXT PRIMARY KEY,
    titulo TEXT NOT NULL,
    organo_nivel1 TEXT,
    organo_nivel2 TEXT,
    organo_nivel3 TEXT,
    tipo_convocatoria TEXT,
    presupuesto_total NUMERIC,
    fecha_inicio_solicitud DATE,
    fecha_fin_solicitud DATE,
    fecha_fin_calculada DATE,                   -- parsed from extract text, NOT from BDNS
    fecha_fin_verificar BOOLEAN NOT NULL DEFAULT FALSE,
    tipos_beneficiarios TEXT[] DEFAULT '{}',
    sectores JSONB DEFAULT '[]',                -- [{"codigo": "72", "descripcion": "..."}]
    regiones TEXT[] DEFAULT '{}',
    descripcion_finalidad TEXT,
    fondos TEXT[] DEFAULT '{}',
    mrr BOOLEAN,
    abierto BOOLEAN,                            -- BDNS flag; unreliable, dates are authoritative
    url_bdns TEXT,
    boe_cve TEXT,
    boe_url TEXT,
    fecha_recepcion DATE,
    fecha_publicacion_boe DATE,
    raw JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_convocatorias_recepcion ON convocatorias(fecha_recepcion);
CREATE INDEX IF NOT EXISTS idx_convocatorias_fin ON convocatorias(fecha_fin_solicitud);

-- ============================================================
-- boe_extractos: BOE Section V-B documents carrying a BDNS code.
-- Used as the join to convocatorias and for the completeness cross-check
-- (extract whose BDNS code has no convocatorias row = missing).
-- ============================================================
CREATE TABLE IF NOT EXISTS boe_extractos (
    identificador TEXT PRIMARY KEY,             -- BOE-B-2026-39074
    codigo_bdns TEXT,
    titulo TEXT NOT NULL,
    departamento TEXT,
    publication_date DATE NOT NULL,
    url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_boe_extractos_bdns ON boe_extractos(codigo_bdns);
CREATE INDEX IF NOT EXISTS idx_boe_extractos_date ON boe_extractos(publication_date);

-- ============================================================
-- aid_matches: deterministic (convocatoria, client) matches. No LLM.
-- ============================================================
CREATE TABLE IF NOT EXISTS aid_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    convocatoria_id TEXT NOT NULL REFERENCES convocatorias(codigo_bdns) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    gestoria_id UUID NOT NULL REFERENCES gestorias(id) ON DELETE CASCADE,
    fit_score REAL,
    fit_reasons TEXT[] DEFAULT '{}',
    failed_requirements TEXT[] DEFAULT '{}',
    amount_display TEXT,
    deadline DATE,                              -- denormalised from convocatorias
    deadline_verify BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT DEFAULT 'pendiente',            -- pendiente, en_curso, completada, descartada
    assignee TEXT,
    snoozed_until DATE,
    gestoria_feedback TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT uq_aid_matches_conv_client UNIQUE (convocatoria_id, client_id)
);
CREATE INDEX IF NOT EXISTS idx_aid_matches_gestoria ON aid_matches(gestoria_id);
CREATE INDEX IF NOT EXISTS idx_aid_matches_client ON aid_matches(client_id);
CREATE INDEX IF NOT EXISTS idx_aid_matches_status ON aid_matches(status);

-- ============================================================
-- Subvención classification on the regulatory archive.
-- ============================================================
ALTER TABLE regulatory_items ADD COLUMN IF NOT EXISTS is_subvencion BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_regulatory_items_subvencion ON regulatory_items(is_subvencion)
    WHERE is_subvencion;
-- Backfill from the relevance tags is not possible (they were never stored);
-- approximate on the title for items already ingested.
UPDATE regulatory_items SET is_subvencion = TRUE
WHERE NOT is_subvencion
  AND title ~* '(subvenci|ayudas?\s|bases reguladoras|convocatoria)';

-- Client facts used by the ayudas filter (facturacion_anual, fecha_constitucion,
-- tamano_pyme) live in clients.metadata JSONB for Phase 1; promote to columns
-- once the pilot shows which thresholds actually filter.
