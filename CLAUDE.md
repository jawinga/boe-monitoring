# CLAUDE.md — BOE/BORME Regulatory Monitoring & Impact Engine

## Project Overview

Automated pipeline for Operux that monitors Spain's BOE and BORME daily, matches regulatory changes against a gestoría's client portfolio, generates plain-language impact summaries in Spanish, and routes actionable tasks to the right team member. The differentiator is client-level "so what?" analysis — not just alerting, but telling the gestoría which of their 200 clients are affected, what action to take, and by when.

## Architecture (3 Domains)

```
BOE API → Python Ingestion → Claude Extraction → PostgreSQL
                                                      ↓
Next.js Dashboard ← Matching Engine → Email Digest / Alerts
       ↑
Client Portfolio (CIF, CNAE, provincia, entity type, convenio...)
```

### 1. Regulatory Feed Ingestion

- Daily cron (~7:45 AM) fetches BOE sumario JSON from `https://boe.es/datosabiertos/api/boe/sumario/{YYYYMMDD}`
- For each item in Sections I, II, III: fetch full HTML via `url_html`
- Claude API (Sonnet) extracts: affected sectors, entity types, geographic scope, effective dates, modified laws, plain-language summary
- Store structured output in PostgreSQL `regulatory_items` table

### 2. Client Portfolio Model

- Each gestoría client has a profile: CIF, CNAE codes, tax regime, entity type, provincia/comunidad, convenio colectivo, employee count, active regulations
- Gestorías populate this via Next.js dashboard (one-time setup, then maintained)
- High switching cost = moat once data is loaded

### 3. Matching & Action Engine

- Coarse filter: sector/geographic/entity type overlap
- Fine-grained: Claude API call per candidate match (full regulatory text + client profile → material impact? action required? deadline? risk level?)
- Output: structured action items with priority, deadline, assigned team member
- Delivery: email digest (Phase 1), WhatsApp for high-priority (Phase 3)

## Tech Stack

| Layer                    | Tech                                                    |
| ------------------------ | ------------------------------------------------------- |
| Orchestration            | n8n (on Hetzner VPS)                                    |
| Ingestion & Processing   | Python 3.12+ (httpx, beautifulsoup4, pydantic)          |
| AI Extraction & Analysis | Claude API via anthropic SDK (claude-sonnet-4-20250514) |
| Database                 | PostgreSQL 16 on Hetzner VPS                            |
| Dashboard                | Next.js 14+ (App Router), deployed on Vercel            |
| Email                    | Resend or similar transactional email                   |

## Project Structure

```
boe-monitor/
├── CLAUDE.md                    # This file
├── README.md
├── pyproject.toml               # Python project config (uv or poetry)
│
├── ingestion/                   # Domain 1: Regulatory Feed Ingestion
│   ├── __init__.py
│   ├── boe_client.py            # BOE Open Data API client
│   ├── borme_client.py          # BORME API client (Phase 2)
│   ├── html_parser.py           # Extract clean text from disposición HTML
│   ├── extractor.py             # Claude API structured extraction
│   ├── models.py                # Pydantic models for regulatory items
│   └── daily_run.py             # Entry point for daily ingestion cron
│
├── matching/                    # Domain 3: Matching & Action Engine
│   ├── __init__.py
│   ├── coarse_filter.py         # Sector/geographic/entity pre-filter
│   ├── impact_analyzer.py       # Claude API fine-grained impact analysis
│   ├── action_generator.py      # Structured action item creation
│   └── models.py                # Pydantic models for matches/actions
│
├── notifications/               # Delivery layer
│   ├── __init__.py
│   ├── digest_builder.py        # Daily email digest composition
│   └── email_sender.py          # Transactional email dispatch
│
├── db/                          # Database layer
│   ├── __init__.py
│   ├── connection.py            # PostgreSQL connection (asyncpg or psycopg)
│   ├── models.py                # SQLAlchemy or raw SQL table definitions
│   ├── queries.py               # Reusable query functions
│   └── migrations/              # Alembic or raw SQL migrations
│       └── 001_initial_schema.sql
│
├── dashboard/                   # Domain 2: Next.js dashboard (separate deploy)
│   ├── package.json
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx         # Dashboard home
│   │   │   ├── clients/         # Client portfolio CRUD
│   │   │   ├── regulatory/      # Browse regulatory items
│   │   │   ├── matches/         # View matches and action items
│   │   │   └── api/             # API routes for dashboard
│   │   ├── components/
│   │   └── lib/
│   │       └── db.ts            # Database client for dashboard
│   └── tsconfig.json
│
├── tests/
│   ├── test_boe_client.py
│   ├── test_extractor.py
│   ├── test_coarse_filter.py
│   ├── test_impact_analyzer.py
│   └── fixtures/                # Sample BOE API responses, HTML pages
│       ├── sumario_sample.json
│       └── disposicion_sample.html
│
├── scripts/
│   ├── backfill.py              # Process historical BOE dates
│   └── seed_test_clients.py     # Populate test gestoría + clients
│
└── .env.example
```

## Database Schema (PostgreSQL)

```sql
-- Core tables

CREATE TABLE gestorias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    routing_rules JSONB DEFAULT '{}',
    notification_preferences JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gestoria_id UUID REFERENCES gestorias(id) ON DELETE CASCADE,
    cif TEXT NOT NULL,
    name TEXT NOT NULL,
    cnae_codes TEXT[] DEFAULT '{}',
    tax_regime TEXT,               -- 'general', 'simplificado', 'modulos', etc.
    entity_type TEXT,              -- 'SL', 'SA', 'autonomo', 'asociacion', etc.
    provincia TEXT,
    comunidad TEXT,
    convenio_colectivo TEXT,
    num_employees INTEGER DEFAULT 0,
    active_regulations TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE regulatory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,           -- 'BOE', 'BORME', 'BOCM'
    publication_date DATE NOT NULL,
    section TEXT,                   -- 'I', 'II', 'III', 'IV', 'V'
    department TEXT,
    title TEXT NOT NULL,
    full_text_url TEXT,
    full_text TEXT,                 -- cached full text (cleaned HTML)
    ai_summary TEXT,
    affected_sectors TEXT[] DEFAULT '{}',
    affected_entity_types TEXT[] DEFAULT '{}',
    geographic_scope TEXT[] DEFAULT '{}',  -- ['nacional', 'Madrid', 'Andalucía'...]
    effective_date DATE,
    modifies_law TEXT,
    deadline DATE,
    raw_api_response JSONB,
    extraction_model TEXT,          -- track which Claude model was used
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    regulatory_item_id UUID REFERENCES regulatory_items(id),
    client_id UUID REFERENCES clients(id),
    match_confidence REAL,          -- 0.0 to 1.0
    impact_summary TEXT,            -- plain Spanish, for the gestoría
    required_action TEXT,
    deadline DATE,
    priority TEXT,                  -- 'alta', 'media', 'baja', 'informativa'
    assigned_to TEXT,               -- team member name/email
    status TEXT DEFAULT 'pendiente', -- 'pendiente', 'en_curso', 'completada', 'descartada'
    gestoria_feedback TEXT,         -- for match quality tuning (Phase 3)
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_regulatory_items_date ON regulatory_items(publication_date);
CREATE INDEX idx_regulatory_items_source ON regulatory_items(source);
CREATE INDEX idx_clients_gestoria ON clients(gestoria_id);
CREATE INDEX idx_clients_cnae ON clients USING GIN(cnae_codes);
CREATE INDEX idx_matches_status ON matches(status);
CREATE INDEX idx_matches_client ON matches(client_id);
CREATE INDEX idx_matches_regulatory ON matches(regulatory_item_id);
```

## BOE Open Data API Reference

**Daily Sumario:**

```
GET https://boe.es/datosabiertos/api/boe/sumario/{YYYYMMDD}
```

Returns JSON with structure:

```json
{
  "data": {
    "sumario_nbo": "...",
    "fecha_publicacion": "19/03/2026",
    "diario": [
      {
        "sumario_diario": "BOE",
        "seccion": [
          {
            "codigo": "1",
            "nombre": "I. Disposiciones generales",
            "departamento": [
              {
                "codigo": "...",
                "nombre": "Jefatura del Estado",
                "epigrafe": [
                  {
                    "nombre": "...",
                    "item": [
                      {
                        "titulo": "...",
                        "url_html": "/boe/dias/2026/03/19/pdfs/BOE-A-2026-XXXX.pdf",
                        "url_pdf": "...",
                        "control": "BOE-A-2026-XXXX"
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}
```

**Full disposición HTML:** Construct from `url_html` field, prepend `https://boe.es` if relative.

**Consolidated legislation (Phase 2+):**

```
GET https://boe.es/datosabiertos/api/legislacion-consolidada?...
```

## Claude API Usage Patterns

### Extraction Prompt (ingestion/extractor.py)

Send cleaned disposición text to Claude Sonnet. System prompt should request structured JSON output with these fields:

- `summary`: 2-3 sentence plain-language Spanish summary
- `affected_sectors`: array of CNAE sector groups or descriptive tags
- `affected_entity_types`: array — ['SL', 'SA', 'autonomo', 'todas', ...]
- `geographic_scope`: array — ['nacional'] or specific CCAA/provincias
- `effective_date`: ISO date string or null
- `modifies_law`: reference to modified legislation or null
- `deadline`: ISO date for compliance deadline or null
- `relevance_tags`: freeform tags for matching
- `relevant_for_businesses`: false for items with no general effect on businesses (individual grants, one company's authorisation...). Matching skips them.
- Entity types and comunidades use a closed vocabulary (see `prompts/extraction.txt`); the coarse filter also folds accents/plurals.
- Long texts are sent as head + tail (`lib/text.truncate_head_tail`) so the disposiciones finales (entrada en vigor, plazos) survive.

Use Pydantic model to validate Claude's JSON response. Retry with stricter prompt on validation failure.

### Impact Analysis Prompt (matching/impact_analyzer.py)

Input: full regulatory text + client profile JSON.
Ask Claude to assess:

- Is this client materially affected? (yes/no with confidence 0-1)
- What specific obligation or change applies to them?
- What action must the gestoría take?
- What is the deadline?
- What is the risk of non-compliance?
- Priority: alta/media/baja/informativa

All outputs in Spanish. Keep prompts in Spanish for better domain accuracy.

## Key Conventions

### Python

- Python 3.12+, use `uv` for dependency management
- Pydantic v2 for all data models — validate everything from API responses and Claude outputs
- `httpx` for async HTTP (BOE API + Claude API)
- Type hints everywhere, no `Any` unless truly unavoidable
- Logging with `structlog` — structured JSON logs
- All Claude API calls go through a thin wrapper in a shared `lib/claude_client.py` for retry logic, token counting, cost tracking
- Keep prompts as separate `.txt` or `.jinja2` files in a `prompts/` directory, not inline strings
- Spanish for all user-facing strings and AI outputs; English for code, comments, and logs

### Next.js Dashboard

- App Router, TypeScript strict mode
- Server Components by default, Client Components only when interactive
- Tailwind CSS for styling
- Use server actions for mutations
- shadcn/ui for component library

### Testing

- pytest for Python, with fixtures for sample BOE data
- Keep sample API responses in `tests/fixtures/` — the BOE API is free but we don't want to hit it in tests
- Mock Claude API calls in tests — test prompt construction and response parsing, not the model itself

### Environment Variables

```
ANTHROPIC_API_KEY=sk-ant-...
DATABASE_URL=postgresql://user:pass@host:5432/boe_monitor
BOE_BASE_URL=https://boe.es/datosabiertos/api
RESEND_API_KEY=re_...
```

## Build Phases & Current Status

### Phase 1 — MVP (current)

- [x] Project structure and CLAUDE.md
- [x] BOE API client (`ingestion/boe_client.py`)
- [x] HTML parser for disposición text
- [x] Claude extraction pipeline
- [x] PostgreSQL schema + migrations
- [x] Coarse matching filter
- [x] Fine-grained impact analysis
- [ ] Email digest builder
- [x] Daily cron orchestration (n8n or standalone)
- [x] Seed data: 5-10 test client profiles across different sectors
- [x] Next.js dashboard: client CRUD + match viewer

### Phase 2 (weeks 4-6)

- [ ] BORME integration (CIF-based matching)
- [ ] BOCM (Madrid regional boletín)
- [ ] Consolidated legislation diffs ("what changed in Ley X")

### Phase 3 (weeks 7-12)

- [ ] Gestoría software integrations (A3, Sage Despachos, DELSOL)
- [ ] Feedback loop for match quality tuning
- [ ] WhatsApp alerts for high-priority items

## Common Tasks

```bash
# Run daily ingestion for a specific date
python -m ingestion.daily_run --date 2026-03-19

# Backfill a date range
python scripts/backfill.py --from 2026-03-01 --to 2026-03-19

# Run matching for today's regulatory items
python -m matching.coarse_filter --date 2026-03-19

# Ayudas: BDNS poll + BOE V-B join (daily), 90-day backfill, deterministic matching
python -m ingestion.ayudas_run --date 2026-03-19
python -m ingestion.ayudas_run --from 2026-01-01 --to 2026-03-19 --skip-existing
python -m matching.daily_ayudas

# Seed test client data
python scripts/seed_test_clients.py

# Run tests
pytest tests/ -v

# Apply database migrations (fresh database; on an existing one apply only the new files)
for f in db/migrations/*.sql; do psql $DATABASE_URL -f "$f"; done
```

## Cost Tracking

Target: €2-5/day per gestoría in Claude API costs. At €150-300/month pricing, margins are comfortable.

- Track tokens per extraction and per impact analysis call
- Log costs in a `usage_log` table or structured logs
- Alert if daily cost exceeds €10 for any single gestoría

## Important Domain Notes

- BOE publishes Monday-Saturday (no Sundays, no holidays listed in `dias_inhabiles`)
- Section I = Disposiciones generales (highest impact — laws, royal decrees)
- Section II = Autoridades y personal (appointments, competitions)
- Section III = Otras disposiciones (grants, convenios, tax specifics)
- Sections IV-V = lower priority for gestorías (job listings, announcements)
- CNAE codes are the standard Spanish sector classification — a client with CNAE 8621 (general medical practice) needs health regulation alerts
- Convenio colectivo matching is critical for labor law changes
- CIF matching against BORME catches company-specific filings (mergers, capital changes, board appointments)
