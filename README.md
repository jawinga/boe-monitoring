# BOE Regulatory Impact Engine

An automated pipeline that monitors Spain's Official State Gazette (BOE) daily, extracts structured regulatory intelligence using Claude, and tells each gestoría exactly which of their 200+ clients are affected — what action to take, and by when.

---

## The Problem

Spanish gestorías (accounting and tax advisory firms) are legally responsible for keeping their clients compliant with regulatory changes. Every weekday, the BOE publishes 40–120 new disposiciones: laws, decrees, tax rulings, labor regulations, and sector-specific mandates.

Reading all of them and deciding which apply to which client is hours of work. Today this is done manually, or not at all. The hard part is not finding the regulation — it is the client-level "so what": does this affect *my* client's CNAE sector? Their entity type? Their labor convenio? Their comunidad autónoma?

This system automates that entire chain, from fetching the BOE to routing a prioritized action item to the right team member.

---

## Architecture

```
BOE Open Data API (JSON/XML)
        │
        ▼
┌───────────────────┐
│  Python Ingestion │  httpx + BeautifulSoup4
│  (daily cron)     │  Sections I, II, III only
└────────┬──────────┘
         │  cleaned regulatory text
         ▼
┌───────────────────┐
│  Claude Sonnet    │  Structured extraction:
│  Extraction       │  sectors, entity types, geo scope,
└────────┬──────────┘  effective dates, convenios, deadlines
         │  ExtractionResult (Pydantic)
         ▼
┌───────────────────┐
│  PostgreSQL 16    │  regulatory_items, clients,
│                   │  matches, gestorias
└────────┬──────────┘
         │
         ▼
┌────────────────────────────────┐
│       Two-Stage Matcher        │
│                                │
│  1. Coarse Filter (Python)     │  sector / geo / entity scoring
│     → MatchCandidate list      │  no API calls, very fast
│                                │
│  2. Claude Impact Analysis     │  per candidate: is this client
│     → ImpactAnalysisResult     │  materially affected? what action?
└────────┬───────────────────────┘
         │  Match + ActionItem records
         ▼
┌─────────────────┐    ┌──────────────────┐
│  Next.js        │    │  Email Digest     │
│  Dashboard      │    │  (Resend)         │
└─────────────────┘    └──────────────────┘
```

**Orchestration:** n8n cron triggers ingestion at 7:45 AM daily, after BOE publishes the day's sumario.

---

## How It Works

### 1. Regulatory Feed Ingestion

The BOE Open Data API returns a structured JSON index (`sumario`) for each publication date. The ingestion pipeline:

- Fetches the daily sumario and filters to Sections I–III (disposiciones generales, autoridades y personal, otras disposiciones)
- For each item, fetches the full XML from `boe.es` and extracts clean regulatory text using a fallback chain: block tags → `<texto>` element → full document text, handling BOE's inconsistent XML structure
- Sends the cleaned text to Claude Sonnet with a Spanish-language system prompt that returns structured JSON: affected sectors (CNAE labels), entity types, geographic scope, effective date, deadlines, and a 2–3 sentence plain-language summary
- Persists results to PostgreSQL via idempotent upserts (safe to re-run for the same date)

### 2. Client Portfolio Model

Each gestoría client carries a full regulatory profile: CIF, CNAE codes, tax regime, entity type, provincia, comunidad autónoma, convenio colectivo, and employee count. Gestorías manage this via the dashboard. The richer this profile, the more accurate the matching.

### 3. Two-Stage Matching Engine

Running a Claude call against every (regulation × client) pair would be both slow and expensive. The matching engine uses a two-stage approach:

**Stage 1 — Coarse Filter (zero API cost)**

Each regulatory item is scored against each client profile using overlap rules:

| Signal | Score |
|--------|-------|
| CNAE sector overlap | +0.5 |
| Convenio colectivo match | +0.5 |
| Geographic overlap (regional) | +0.3 |
| Geographic overlap (national) | +0.1 |
| Entity type match | +0.2 |

Candidates below a 0.3 threshold are dropped. If a regulation targets specific sectors and the client has zero sector overlap, it is hard-filtered regardless of other signals.

**Stage 2 — Claude Fine-Grained Analysis (per surviving candidate)**

Claude receives the full regulatory text plus the client's complete profile and returns a structured `ImpactAnalysisResult`:

- `is_affected` — boolean
- `confidence` — 0.0 to 1.0
- `specific_obligation` — what the regulation requires of this client
- `required_action` — what the gestoría must do
- `deadline` — ISO date
- `non_compliance_risk` — consequence of inaction
- `priority` — `alta` / `media` / `baja` / `informativa`
- `impact_summary` — 1–2 sentences in Spanish for the gestoría

Final match confidence blends both signals: **30% coarse filter score + 70% Claude confidence**. Only confirmed affected candidates become persisted matches.

---

## Engineering Notes

**CNAE Hierarchy Matching**

The official CNAE 2025 classification has 1,000+ codes organized into secciones, divisiones, grupos, and clases. A regulation might say "sector sanitario" but a client's code is `8621` (Actividades de medicina general ambulatoria). The `cnae_lookup.py` module parses the official `cnae-nodes.xml` (313 KB), builds parent chains for every code, and resolves hierarchical overlap so broad regulatory language matches specific client codes.

**Geographic Normalization**

BOE sends region names in 20+ variants: "Comunidad de Madrid", "Comunidad Autónoma de Madrid", "C. de Madrid", "Madrid (Comunidad Autónoma)", etc. A normalization table maps all variants to canonical lowercase strings before comparison.

**Resilient Claude Calls**

All Claude calls go through `lib/claude_client.py`, which handles `RateLimitError` with exponential backoff (2s × attempt), retries up to 3 times on `APIError`, strips markdown code fences from JSON responses, and logs `input_tokens` + `output_tokens` per call for cost tracking.

**Prompt-as-Code**

System prompts live in `prompts/` as plain `.txt` files (`extraction.txt`, `impact_analysis.txt`), not inline strings. This allows prompt iteration without redeploying code and makes prompt history trackable in git.

---

## Stack

| Layer | Tech | Why |
|-------|------|-----|
| Orchestration | n8n | Visual cron + retry without custom scheduler |
| Ingestion | Python 3.12, httpx, BeautifulSoup4 | Async HTTP, robust XML parsing |
| AI | Claude API (Sonnet), anthropic SDK | Best Spanish legal text comprehension |
| Data validation | Pydantic v2 | Strict models for API responses and Claude outputs |
| Database | PostgreSQL 16, psycopg-pool | Array types (CNAE), GIN indexes for overlap queries |
| Dashboard | Next.js 14 App Router, TypeScript | Server Components, Supabase Auth |
| Styling | Tailwind CSS 4 | Editorial design: alabaster background (`#F4F4F0`), ink-black type and heavy borders, burgundy (`#800020`) for danger/urgency, serif headlines with monospace labels. Tokens live in `dashboard/src/app/globals.css` |
| Logging | structlog | Structured JSON logs with token usage per run |
| Deployment | Hetzner VPS + Vercel | VPS for cron/DB workloads, Vercel for Next.js |

---

## Dashboard

The Next.js dashboard is the gestoría's daily interface.

**Home — Urgency-First Morning Briefing**
Opens with an overdue/due-this-week banner, a stats row (BOE items today, active matches, pending actions, items due this week), team action assignments grouped by responsible member, and a sidebar of today's high-priority regulatory highlights with AI summaries.

**Match Tracker (`/matches`)**
Card-based action tracker. Filter by status (`pendiente / en_curso / completada / descartada`) or priority. Real-time search across client name, CIF, regulatory title, and assigned person. Inline status updates. Overdue deadlines highlighted in red.

**Regulatory Archive (`/regulatory`)**
Browse BOE items by date with a date picker. Filter by section (I/II/III) or priority (alta/media/baja/informativa), step day by day with the date controls, and search across title, summary, and department. Shows effective dates, deadlines, and affected sector counts.

**Client Portfolio (`/clients`)**
Full CRUD for client profiles: CIF, CNAE codes, entity type, tax regime, provincia, convenio colectivo, employee count. The richer the profile, the better the matching.

Auth is handled by Supabase. All dashboard routes are protected by session middleware. Data is scoped to the authenticated gestoría's ID. Security headers (CSP, `X-Frame-Options: DENY`, `Referrer-Policy`) are applied at the middleware layer.

---

## Local development with Docker

Runs Postgres 16, the dashboard (hot reload) and the pipeline with no local Python/Node/Postgres install. Only Supabase Auth stays hosted.

```bash
cp .env.example .env     # set NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY (and ANTHROPIC_API_KEY for live runs)
docker compose up        # Postgres (migrations applied on first start) + dashboard at http://localhost:3000

# Run the daily pipeline once (default: offline fixtures, MOCK_CLAUDE=1)
docker compose run --rm pipeline
# Live run for a date (needs ANTHROPIC_API_KEY, MOCK_CLAUDE=0)
docker compose run --rm -e MOCK_CLAUDE=0 pipeline python scripts/run_daily_pipeline.py --date 2026-03-19
# Seed test clients
docker compose run --rm pipeline python scripts/seed_test_clients.py

# Reset the database (drops the volume; migrations re-run on next up)
docker compose down -v
```

Migrations in `db/migrations/` only run on a fresh volume. Postgres is also exposed on `localhost:5432`. Compose passes `POSTGRES_USER/PASSWORD/DB/HOST/PORT` to the dashboard and pipeline, which build the connection from those parts at runtime with SSL off (the local container has no TLS). `DATABASE_URL` is only the hosted / outside-Docker form: when set it takes precedence and behaves as before (SSL enforced unless the URL has `sslmode`), so hosted setups are unchanged.

## Setup

**Prerequisites:** Python 3.12+, `uv`, PostgreSQL 16, Node.js 18+

```bash
# Python environment
uv sync
cp .env.example .env
# Set: ANTHROPIC_API_KEY, DATABASE_URL, RESEND_API_KEY

# Database
psql $DATABASE_URL -f db/migrations/001_initial_schema.sql

# Seed test clients
python scripts/seed_test_clients.py

# Dashboard
cd dashboard && npm install && npm run dev
```

```bash
# Run daily ingestion (or let n8n cron handle it)
python -m ingestion.daily_run --date 2026-05-14

# Run matching for today's regulatory items
python -m matching.daily_match --date 2026-05-14

# Backfill a date range
python scripts/backfill.py --from 2026-01-01 --to 2026-05-14

# Tests
pytest tests/ -v
```

---

## Roadmap

**Phase 2**
- BORME integration — CIF-based company filing alerts (mergers, capital changes, board appointments)
- BOCM — Madrid regional boletín
- Consolidated legislation diffs — detect what changed in a given Ley across versions

**Phase 3**
- Gestoría software integrations — A3, Sage Despachos, DELSOL
- Match quality feedback loop — gestorías rate matches to tune prompts
- WhatsApp notifications for `alta`-priority items

---

## Project Structure

```
boe-monitoring/
├── ingestion/          # BOE API client, XML parser, Claude extraction, daily runner
├── matching/           # Coarse filter, CNAE lookup, Claude impact analyzer, action generator
├── notifications/      # Email digest builder and sender (Phase 1.5)
├── db/                 # Connection pool, Pydantic models, parameterized queries, migrations
├── lib/                # Shared Claude wrapper (retry, cost tracking, mock mode)
├── prompts/            # System prompts as .txt files (extraction, impact analysis)
├── scripts/            # Backfill and seed utilities
├── tests/              # pytest suite with fixture BOE data, mocked Claude responses
├── dashboard/          # Next.js 14 App Router dashboard (Vercel deploy)
└── public/             # cnae-nodes.xml — official CNAE 2025 hierarchy (313 KB)
```
