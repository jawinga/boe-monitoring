# BOE Monitoring — Regulatory Impact Engine

Automated pipeline that monitors Spain's BOE and BORME daily, matches regulatory changes against a gestoría's client portfolio, and generates plain-language impact summaries in Spanish. The core value is client-level analysis: not just alerting, but telling the gestoría which of their clients are affected, what action to take, and by when.

## Overview

The system runs in three domains:

1. **Regulatory Feed Ingestion** — fetches the daily BOE sumario, extracts full text from each disposición, and uses Claude (Sonnet) to produce structured metadata: affected sectors, entity types, geographic scope, effective dates, and a plain-language summary.

2. **Client Portfolio Matching** — each gestoría client has a profile (CIF, CNAE codes, tax regime, entity type, provincia, convenio colectivo). A coarse filter narrows candidates, then a fine-grained Claude call per match determines material impact, required action, deadline, and priority.

3. **Notifications & Dashboard** — matched action items are delivered as a daily email digest. A Next.js dashboard lets gestorías manage their client portfolio and review matches.

**Stack:** Python 3.12, Claude API (anthropic SDK), PostgreSQL 16, n8n (orchestration), Next.js (dashboard), Resend (email).

## Setup

### Prerequisites

- Python 3.12+
- `uv` package manager
- PostgreSQL 16
- Node.js 18+ (for dashboard)

### Python environment

```bash
uv sync
cp .env.example .env
# fill in ANTHROPIC_API_KEY, DATABASE_URL, RESEND_API_KEY
```

### Database

```bash
psql $DATABASE_URL -f db/migrations/001_initial_schema.sql
```

### Dashboard

```bash
cd dashboard
npm install
npm run dev
```

## Usage

```bash
# Run daily ingestion for a specific date
python -m ingestion.daily_run --date 2026-03-19

# Backfill a date range
python scripts/backfill.py --from 2026-03-01 --to 2026-03-19

# Run matching for today's regulatory items
python -m matching.coarse_filter --date 2026-03-19

# Seed test client data
python scripts/seed_test_clients.py

# Run tests
pytest tests/ -v
```

The n8n cron triggers daily ingestion at 7:45 AM, after BOE publishes the day's sumario.

## Build Status

### Phase 1 — MVP

**Database**

- [x] `db/connection.py` — PostgreSQL connection pool (psycopg)
- [x] `db/models.py` — Pydantic models for Gestoria and Client
- [x] `db/queries.py` — upsert regulatory item, get candidates (array overlap), upsert match, get matches by gestoría
- [x] `db/migrations/001_initial_schema.sql` — full schema (gestorias, clients, regulatory_items, matches + indexes)

**Ingestion Pipeline**

- [x] `ingestion/models.py` — Pydantic models for BOE API responses and ExtractionResult
- [x] `ingestion/boe_client.py` — fetches sumario JSON, filters sections I/II/III, fetches item XML
- [x] `ingestion/html_parser.py` — extracts clean text and metadata from disposición XML
- [x] `ingestion/extractor.py` — Claude extraction pipeline with file-based Spanish prompt
- [x] `ingestion/daily_run.py` — full pipeline entry point with --date CLI flag and token tracking
- [x] `lib/claude_client.py` — shared Claude wrapper with retry logic and cost tracking
- [x] `prompts/extraction.txt` — Spanish system prompt for structured regulatory extraction

**Matching Engine**

- [x] `matching/models.py` — Pydantic models: ImpactAnalysisResult, Match, ActionItem, MatchCandidate
- [x] `matching/coarse_filter.py` — sector / geographic / entity-type pre-filter against client portfolio
- [x] `matching/impact_analyzer.py` — fine-grained Claude call per candidate (material impact? action? deadline? priority?)
- [x] `matching/action_generator.py` — produce structured action items from impact analysis output

**Notifications**

- [ ] `notifications/digest_builder.py` — compose daily email digest from today's matches grouped by gestoría
- [ ] `notifications/email_sender.py` — dispatch via Resend

**Seed & Scripts**

- [x] `scripts/seed_test_clients.py` — insert 5–10 test gestoría clients across different sectors, CNAE codes, and entity types

**Tests**

- [x] `tests/test_boe_client.py` — fetch sumario, parse items, handle non-publication days
- [x] `tests/test_extractor.py` — prompt construction, Claude response parsing, Pydantic validation
- [x] `tests/test_coarse_filter.py` — sector/geo/entity matching logic with fixture clients
- [x] `tests/test_impact_analyzer.py` — mock Claude response, validate action item output

**Dashboard (Next.js)**

- [x] Home page — urgency-first morning dashboard (overdue banner, stats row, team actions, regulatory highlights)
- [x] API routes — `/api/regulatory`, `/api/matches`, `/api/stats`, `/api/clients`
- [x] Live database connection — postgres.js client with SSL, mock-data fallback
- [x] Security middleware — CSP headers, input validation (`validate.ts`), X-Frame-Options, no-cache on API
- [x] Loading & error states — skeleton UI, error boundary with retry
- [x] Accessibility — ARIA labels, empty states in Spanish, proper heading hierarchy
- [x] **Authentication & authorization** — gestoría sign-in, session management, row-level data isolation
- [ ] Client portfolio CRUD (`/clients`) — add, edit, delete gestoría clients with all profile fields
- [ ] Regulatory items browser (`/regulatory`) — list and search today's and past items
- [ ] Match viewer (`/matches`) — review action items, update status, filter by priority

### Phase 1.5 — Authentication & Core Engine (next up)

**Authentication (blocking for multi-tenant use)**

- [x] Supabase Auth integration — email/password sign-up and sign-in for gestorías
- [x] Session middleware — protect dashboard routes, redirect unauthenticated users to `/login`
- [ ] Row-level security — scope all queries to the authenticated gestoría's `gestoria_id`
- [x] Sign-in page (`/login`) and registration page (`/register`)
- [ ] User-gestoría association — link auth users to `gestorias` table

**Matching Engine (core product value)**

- [x] `matching/coarse_filter.py` — sector / geographic / entity-type pre-filter against client portfolio
- [x] `matching/impact_analyzer.py` — fine-grained Claude call per candidate (material impact? action? deadline? priority?)
- [x] `matching/action_generator.py` — produce structured action items from impact analysis output

**Notifications**

- [ ] `notifications/digest_builder.py` — compose daily email digest from today's matches grouped by gestoría
- [ ] `notifications/email_sender.py` — dispatch via Resend

**Seed & Scripts**

- [x] `scripts/seed_test_clients.py` — insert 5–10 test gestoría clients across different sectors, CNAE codes, and entity types

**Tests**

- [x] `tests/test_boe_client.py` — fetch sumario, parse items, handle non-publication days
- [x] `tests/test_extractor.py` — prompt construction, Claude response parsing, Pydantic validation
- [x] `tests/test_coarse_filter.py` — sector/geo/entity matching logic with fixture clients
- [x] `tests/test_impact_analyzer.py` — mock Claude response, validate action item output

### Phase 2

- [ ] BORME integration (`ingestion/borme_client.py`) — CIF-based company filings
- [ ] BOCM support — Madrid regional boletín
- [ ] Consolidated legislation diffs — detect what changed in a given Ley

### Phase 3

- [ ] Gestoría software integrations (A3, Sage Despachos, DELSOL)
- [ ] Match quality feedback loop — gestorías rate matches to tune prompts
- [ ] WhatsApp alerts for high-priority items
