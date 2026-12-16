-- Ayudas confidence model: tiers, per-requirement checks, LLM-extracted call
-- requirements and verifier verdict. See docs/ayudas-contract.md.

ALTER TABLE convocatorias ADD COLUMN IF NOT EXISTS requirements JSONB;            -- CallRequirements (quote-verified)
ALTER TABLE convocatorias ADD COLUMN IF NOT EXISTS requirements_extracted_at TIMESTAMPTZ;
ALTER TABLE convocatorias ADD COLUMN IF NOT EXISTS source_text TEXT;              -- BOE extract / bases text used for extraction
ALTER TABLE convocatorias ADD COLUMN IF NOT EXISTS source_hash TEXT;

ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'por_verificar'
    CHECK (tier IN ('compatible', 'por_verificar', 'descartada'));
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS checks JSONB NOT NULL DEFAULT '[]';
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS presupuesto_total_display TEXT;
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS max_per_beneficiary_display TEXT;
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS max_per_beneficiary_quote TEXT;
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS verifier_verdict JSONB;
-- Why a gestor discarded a match (feedback loop for the exclusion rules).
ALTER TABLE aid_matches ADD COLUMN IF NOT EXISTS discard_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_aid_matches_tier ON aid_matches(tier);
