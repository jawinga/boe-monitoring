-- Add convenios_colectivos column to regulatory_items
-- Stores convenio names extracted by Claude for labor law matching
ALTER TABLE regulatory_items
    ADD COLUMN IF NOT EXISTS convenios_colectivos TEXT[] DEFAULT '{}';
