# Version A — Editorial Morning Paper

**Who it is for:** the gestoría partner or senior gestor who opens Opeflux once each morning, reads it like a newspaper and then acts. It keeps the current alabaster / ink / burgundy identity, so it is the least disruptive option for a pilot.

**What it sacrifices:** speed for heavy users. There is no keyboard triage, no command palette, no saved views and no dense table. Queues are cards, so a portfolio of about 200 clients will scroll a lot until step 12 of the plan (pagination, table toggle) lands.

## What changed (must-dos)

| # | Item | Where |
|---|------|-------|
| M1 | Section badges legible (I, II and III all white on ink) | `regulatory/page.tsx` |
| M2 | Urgent and team rows are links that open the match modal (`/matches?open=<id>`), plus a "Revisar pendientes" header action | `UrgentBanner`, `TeamActions`, `page.tsx` |
| M3 | Real last-sync timestamp (or "Datos de demostración" when there is no database), and boe.es links on regulations and in the modal | `page.tsx`, `fetchLastSync`, `labels.boeUrl` |
| M7 | Match modal leads with "Por qué le afecta", then what to do and the deadline, the risk, and the source. Internal "ID NORMA" removed. "Copiar correo para el cliente" action | `matches/page.tsx` |
| M5 | Searchable CNAE picker over the CNAE-2025 classes (generated from `public/cnae-nodes.xml`), chips, keyboard support | `CnaePicker`, `lib/cnae.ts` |
| M6 | CSV import: choose file, preview with per-row validation, confirm. Entry point in the clients header and empty state | `ClientImportModal`, `lib/csv.ts` |
| M8 | Invented "+3 vs ayer" / "+5 nuevos" chips removed. Stats are real counts only | `StatsRow` |
| M9 | Loading, error and empty states are distinct, with "Reintentar" and "Limpiar filtros" | `DataState`, all list pages |
| M10 | Disabled "SINC: AUTOMÁTICO" button replaced by a link to that day's BOE | `regulatory/page.tsx` |

Also: one glossary (Pendiente / En curso / Completada / Descartada, Todos, "5 acciones"), muted text darkened for AA contrast, mobile highlights and sign-out, skip link, day-stepper labels, search on the archive page, delete moved into the edit dialog, mock dates relative to today, and the dead `MatchesTable` / `RegulatoryItemsTable` removed.

## Known gaps
- No bulk CSV endpoint: rows are posted one by one and failures are listed.
- The mock `fetchMatches` / `fetchRegulatoryItems` still fall back to demo data when the database query throws. That is pre-existing and should be removed before a pilot.
- CNAE-2025 does not contain some CNAE-2009 codes already used in seed data (for example 5610). The picker flags them as "no reconocido" instead of rejecting them.
- Not covered yet: workload badge on client cards, "X clientes afectados" per regulation, guided first run.
