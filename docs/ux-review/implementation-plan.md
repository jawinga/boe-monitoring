# Opeflux — Frontend implementation plan

**Source:** UX review, 15 December 2026 (`ux-review.md`) + design library (`boe-design-library/`).
**Scope:** dashboard frontend only (`dashboard/`, Next.js 14, Tailwind 4). The backend/pipeline track (LLM harness PRs) is separate and already in flight.
**Reference for every step:** the design library page and `design-tokens.md` — tokens, glossary, components. Do not invent new styles.
**How to delegate:** one GitHub issue per step, paste the step text, tag `@claude`. Steps 1–9 run in order; steps 6 and 7 can run in parallel (different files).

---

## Phase A — Must-do before the first pilot gestoría

### Step 1 — Fix the visible bugs
- **M1:** `dashboard/src/app/regulatory/page.tsx`, `SECTION_STYLES['I']` — remove the conflicting text-colour class so "SR.I" renders legible (white on black, like sections II and III).
- **Mobile highlights:** `components/RegulatoryHighlights.tsx` — show the top 2–3 highlights on mobile instead of only the last one (fix the `hidden sm:block` misuse).
- **Filler cell:** `components/TeamActions.tsx` — remove the dark ⊕ filler rectangle rendered when the team grid has an odd number of groups; let the grid end cleanly.
- **Acceptance:** all three section badges legible in screenshot; mobile home shows the top highlights; no dark empty card anywhere.

### Step 2 — Make the numbers honest
- **M8:** `components/StatsRow.tsx` — remove the hardcoded `'+3 VS AYER'` / `'+5 NUEVOS'` chips until `fetchStats()` computes real comparisons (vs yesterday / vs last week).
- **M10:** add a last-sync timestamp ("Actualizado hoy a las 07:45", from real ingestion data) in the header or near the stats. Replace the disabled "SINC: AUTOMÁTICO" button with the timestamp, or remove it. Add a boe.es link on every regulation card.
- **Acceptance:** no invented numbers anywhere in the UI; every regulation links to its BOE source.

### Step 3 — One glossary, plain Spanish
- Replace everywhere: `Pdte. / Acl. / X / TOD / ALL / ALR / REQ. / RES. / RED` → full words used identically on every page: `Pendiente / En curso / Completada / Descartada`, `Todos`, and counts as `5 acciones` / `6 disposiciones` / `10 clientes` (never "Docs").
- **Login** (`(auth)/login/page.tsx`): `IDENTIFICADOR_EMAIL` → "Correo electrónico", `CLAVE_ACCESO` → "Contraseña". Add "¿Olvidaste la contraseña?" (Supabase password reset), a show/hide password toggle, and a helpful error message ("Comprueba el correo y la contraseña, o restablece la contraseña").
- **Client form:** submit button "CREAR EXPEDIENTE" → "Guardar cliente". Search placeholders must list what is actually searchable.
- Fix the home header stat wrapping ("4 ACCIONES REQ.").
- **Acceptance:** the same words on every page; no label needs a tooltip to be understood.

### Step 4 — Fix contrast on small text
- `src/app/globals.css`: `--color-text-muted` `#8A8A8A` → ~`#6B6B6B` (3.13:1 → 4.5:1+), and darken the warning gold text on light backgrounds to a bronze that passes WCAG AA at 9–10px. Keep the lighter tones only for large display text.
- **Acceptance:** every small mono label measures ≥ 4.5:1 contrast (measure, don't eyeball).

### Step 5 — Home page becomes a launchpad
- **M2:** `components/UrgentBanner.tsx` and `components/TeamActions.tsx` — urgent banner rows and team-action rows become clickable and open the match detail modal (or navigate to `/matches` with the item selected). Add hover states.
- Add one primary header action: "Revisar pendientes" → the filtered queue.
- **Acceptance:** every urgent row on the home page leads somewhere useful in one click.

### Step 6 — The match modal shows the "why"
- **M7:** show the impact rationale (`impact_summary`), specific obligation, deadline and non-compliance risk, plus a "Ver en boe.es" link. Remove the internal "ID NORMA: 3". Add a "Copiar correo para el cliente" action.
- Note: these fields already exist in the impact-analysis output — this is frontend display work, not new backend work.
- **Acceptance:** a gestoría can decide from the modal alone, without opening anything else.

### Step 7 — Searchable CNAE picker
- **M5:** in `components/ClientFormModal.tsx`, replace the comma-separated CNAE text box with a searchable picker over the official hierarchy the repo already ships (`public/cnae-nodes.xml` + the `cnae_lookup` module). Typing "hostelería" offers 5610, etc. Multi-select with chips; validate codes.
- **Acceptance:** a non-technical user can add a correct CNAE without knowing the code number.

### Step 8 — CSV client import
- **M6:** import flow — upload CSV (CIF, nombre, CNAE, provincia…) → preview table → confirm. Put the import CTA in the clients empty state, and rewrite that empty-state copy in plain Spanish.
- **Acceptance:** 200 clients onboarded in minutes; the empty state teaches the next step.

### Step 9 — Honest data states
- **M9:** replace every silent `catch { // silently fail }` with a visible error state, clearly distinct from "no results" (e.g. "No se han podido cargar las acciones. Reintentar."). Same for the regulatory and clients pages. Improve the no-results state with a "Limpiar filtros" action and guidance.
- Also: give `fetchClients` a mock fallback like matches/regulatory have, so the clients page demos without a database.
- **Acceptance:** API down never looks like an empty queue; loading / empty / error are always distinguishable.

---

## Phase B — Should-do, first month after the pilot starts

### Step 10 — Keyboard-first triage + snooze (S1 + S2)
- Matches page: `J`/`K` to move between matches, number keys to set status, `H` to snooze ("recordar el viernes" — snoozed items resurface automatically), `⌘K`/`Ctrl+K` command palette (build on `cmdk`), `?` shortcut overlay. Every action must stay clickable — shortcuts are an accelerant, never a gate.

### Step 11 — Personal queue + saved views (S3 + S4)
- "Mis acciones" view (assigned to me, sorted by deadline) alongside the team view. Named saved views ("Overdue + alta, assigned to me"). Active filters shown as removable chips with "clear all". Filters persist across navigation.

### Step 12 — Scale the queue (S5 + S6)
- Compact, sortable table view as a toggle next to cards (keep cards as default). Multi-select bulk actions (reassign, snooze, mark done). Server-side pagination or "load more" on all list pages (200 clients = hundreds of cards in the DOM today).

### Step 13 — Connect the archive + show workload (S7 + S8)
- Regulatory cards link to boe.es and to "X clientes afectados" (the matches for that regulation). Add the search box to the archive page (the filter logic already exists; only the input is missing). Client cards show a workload badge ("2 acciones · vence 18 dic") plus a filter for clients with overdue actions.

### Step 14 — Mobile + onboarding (S9 + S10)
- Mobile: nav shows all sections, and sign-out is reachable below `md` (the user menu is currently hidden on mobile). Guided first run after registration: 1) import clients (CSV or sample data), 2) sample morning briefing with the sample portfolio, 3) first real BOE digest. Time-to-first-value in minutes.

---

## Phase C — Later (nice-to-have, N1–N5)

- Progressive disclosure in the match modal (summary first, full AI analysis one click deeper).
- Per-client timeline (regulations that affected them + actions taken).
- Digest email preview in-app.
- Density toggle (compact/comfortable); dark "evening edition" — only after the core loop is solid.

---

## Housekeeping (fold into Phase A)

- Delete dead components `src/components/MatchesTable.tsx` and `src/components/RegulatoryItemsTable.tsx` (imported nowhere).
- Update the README design description (editorial / alabaster / burgundy — not "deep indigo navbar, amber accents").
- Mock data dates generated relative to today, so demos never render everything overdue.
- `aria-label`s on the `[−]`/`[+]` day steppers; label them "Día anterior" / "Día siguiente". Render the chosen date in Spanish next to the date input (`displayDate` is computed but never rendered on the regulatory page).
- Fix filter-label truncation (`TOD / ALR / MED / BAJ` → full words) and add `informativa` to the regulatory priority filter.
- Move Delete out of the client card footer (into the edit modal or behind a menu) — a destructive action should not sit at the same level as Edit on every card.
- Add a skip-to-content link in `layout.tsx`.
