-- Snooze support for the matches queue (bulk "posponer" action).
ALTER TABLE matches ADD COLUMN IF NOT EXISTS snoozed_until DATE;
CREATE INDEX IF NOT EXISTS idx_matches_snoozed ON matches(snoozed_until);
