# BOE Monitoring — Regulatory Impact Engine

Automated pipeline that monitors Spain's BOE and BORME daily, matches regulatory changes against a gestoría's client portfolio, and generates plain-language impact summaries in Spanish. The core value is client-level analysis: not just alerting, but telling the gestoría which of their clients are affected, what action to take, and by when.

## Overview

The system runs in three domains:

1. **Regulatory Feed Ingestion** — fetches the daily BOE sumario, extracts full text from each disposición, and uses Claude (Sonnet) to produce structured metadata: affected sectors, entity types, geographic scope, effective dates, and a plain-language summary.

2. **Client Portfolio Matching** — each gestoría client has a profile (CIF, CNAE codes, tax regime, entity type, provincia, convenio colectivo). A coarse filter narrows candidates, then a fine-grained Claude call per match determines material impact, required action, deadline, and priority.

3. **Notifications & Dashboard** — matched action items are delivered as a daily email digest. A Next.js dashboard lets gestorías manage their client portfolio and review matches.

**Stack:** Python 3.12, Claude API (anthropic SDK), PostgreSQL 16, n8n (orchestration), Next.js 14 (dashboard), Resend (email).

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
