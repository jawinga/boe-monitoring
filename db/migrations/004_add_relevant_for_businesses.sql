-- Migration: 004_add_relevant_for_businesses
-- Claude marks items with no general effect on businesses (an individual grant,
-- a single company's authorisation, a university syllabus...) as not relevant.
-- They are still stored, but the matching engine skips them, which avoids
-- analysing them against every client.
ALTER TABLE regulatory_items
    ADD COLUMN IF NOT EXISTS relevant_for_businesses BOOLEAN NOT NULL DEFAULT TRUE;
