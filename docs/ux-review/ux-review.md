# La Mesa — UX Review of the BOE Monitoring Dashboard

**Date:** 15 December 2026 · **Repo:** `jawinga/boe-monitoring` (public), dashboard at `dashboard/` (Next.js 14, Tailwind 4) · **Reviewer:** Arthur (Muse)

## How this review was done

I cloned the repo read-only to `~/workspace/boe-ux-review/repo` and ran the real dashboard locally. Because the app needs Supabase auth and a Postgres database it does not have here, I ran it from a **scratch copy** (`~/workspace/boe-ux-review/scratch-harness/`, clearly marked, never committed) with auth bypassed and the app's own mock data switched on. The cloned repo itself was left untouched (`git status` clean; one `package-lock.json` change from `npm install` was reverted).

Two things about the screenshots to know before judging them:

- **The mock data is stale.** The repo's mock regulatory items and matches are dated March–July 2026. Viewed in December 2026, every deadline reads as overdue and the home page looks like a firm in crisis. For the screenshots I shifted the mock dates relative to 15 December 2026 (two overdue, one due this week, the rest future) so the pages show the *intended* mix of states. The staleness itself is a finding — see §4.
- **The screenshots show the real pages**, not mockups: the same components, styles and data flow as production, with 5 mock matches, 6 mock regulations and 10 mock clients (from `scripts/seed_test_clients.py`).
- Reference-site screenshots could **not** be captured: headless Chromium's direct network access is blocked by this sandbox's proxy (`ERR_TUNNEL_CONNECTION_FAILED` for linear.app, todoist.com, superhuman.com). The reference research below is therefore grounded in the products' own documentation and in-depth write-ups I read with `browser.search`/`browser.open`, not in screenshots. Every claim about a reference product is tied to a source I actually read.

### Screenshots (all in `screenshots/`)

| File | Page |
|---|---|
| `01-login-desktop.png` | Login (desktop 1440×900) |
| `02-home-desktop.png` | Home / morning briefing (desktop, full page) |
| `03-matches-desktop.png` | Match tracker (desktop, full page) |
| `04-matches-modal.png` | Match detail modal (desktop) |
| `05-regulatory-desktop.png` | Regulatory archive (desktop, full page) |
| `06-clients-desktop.png` | Client portfolio (desktop, full page) |
| `07-clients-new-modal.png` | New-client form modal (desktop) |
| `08-home-mobile.png` | Home (mobile 390×844, full page) |
| `09-matches-mobile.png` | Match tracker (mobile, full page) |

---

## 1. Current state, page by page

### 1.1 Design language — the strongest asset

First, the good news: this dashboard has a **real visual identity**, which most B2B tools never achieve. The tokens in `src/app/globals.css` define an "Editorial / Luxury Utilitarian" system — alabaster `#F4F4F0` background, ink-black `#0A0A0A` text and borders, deep burgundy `#800020` for danger, forest green for success, dark goldenrod for warnings, Cormorant Garamond serif headlines, DM Sans body, Space Mono micro-labels, hard 2px borders and offset block shadows (`6px 6px 0 black`). It reads like the front page of a newspaper — "Edición Diaria" — which is exactly the right metaphor for a daily regulatory briefing. Keep it. Almost everything in §3 is about making the *behaviour* live up to the *look*.

Two housekeeping notes on the identity:

- The README still describes the design as a "deep indigo navbar, amber accents". That is not what the code does any more. Update the README so the next person (or the next AI) doesn't "fix" the design back to indigo.
- The identity is carried almost entirely by typography and borders. That is a strength (Stripe's dashboard works the same way — hierarchy through type and whitespace, not colour), but it makes the small mono labels load-bearing: if they are unreadable or cryptic, the whole page degrades. Several of them are — see §1.6 and §4.

### 1.2 Home — `src/app/page.tsx` (screenshot 02, 08)

**Layout:** sticky top nav; masthead ("Buenos días, María." + date + "47 disposiciones / 4 acciones req."); overdue banner (burgundy) and due-this-week banner (gold); a 2fr/1fr grid with stats row + team actions on the left and "Titulares Regulatorios" in the sidebar.

**What works**

- The urgency-first order is right. Overdue items sit above everything else, in the strongest colour, with a count badge. This is the single most important thing on the page and it is treated that way — the same instinct behind an operational dashboard in Nielsen Norman Group's terms: a dashboard that answers "what needs me *now*?" at a glance.
- The stats row is genuinely glanceable: four huge serif numerals (47 / 5 / 4 / 1) with a one-line trend chip each. NN/g's rule — value larger than label, one comparison per metric — is followed.
- Team Actions grouped by person, sorted by pending count, is a good management view: a gestoría manager can see in one look who is overloaded.
- Mobile stacks cleanly: banners, stats (2×2), team groups, then highlights.

**What doesn't**

- **The urgent rows are not clickable.** `UrgentBanner.tsx` renders rows with no `onClick`, no link, no hover state. The two most urgent items in the whole product are dead ends: to act on one you must navigate to Coincidencias and find it again. The home page should be a *launchpad*, not a poster.
- **The header stat wraps badly.** "47 DISPOSICIONES / 4 ACCIONES REQ." breaks across lines and "REQ." is a truncation of an abbreviation — on mobile it reads "4 ACCIONES REQ." with no way to know what REQ. means. (It means *requeridas*, presumably.)
- **The sidebar is far longer than the main column.** The highlights column runs to roughly twice the height of the stats + team actions column, so the bottom half of the page is a single narrow column of regulation cards. The "Ver el resto del BOE (1)" button sits at the very bottom of that long column, easy to miss.
- **The dark filler cell.** When the team grid has an odd number of groups, `TeamActions.tsx` renders a dark rectangle with a ⊕ glyph to "prevent background from showing through". In the screenshot it reads as a broken or empty card. It is a layout hack visible to users.
- **Hardcoded fake trends.** `StatsRow.tsx` hardcodes `'+3 VS AYER'` and `'+5 NUEVOS'` as literal strings. `fetchStats()` returns no trend data at all. The moment real data loads, these chips will display invented comparisons. A number with a fabricated comparison is worse than no comparison — it teaches users to distrust the numbers.
- **No freshness signal.** Nothing on the page says when the BOE data was last ingested or whether the sync succeeded. The regulatory page has a disabled "SINC: AUTOMÁTICO" button (see §1.4) and that is the only mention of sync anywhere. NN/g's dashboard guidance is explicit here: show data freshness honestly, with a last-updated time, and keep old numbers visible but dimmed while new data loads.
- **No primary action in the header.** NN/g's four-layer dashboard structure is header (one primary action) → metrics → evidence. This header has no action at all. The most useful one would be "Ver acciones pendientes" or a "Marcar todo revisado" — something that moves the morning forward.

### 1.3 Match tracker — `/matches` (screenshots 03, 04, 09)

**Layout:** header with volume + overdue alert; search + two filter groups (status, priority); a counts strip; a card grid (up to 4 columns); click a card → detail modal with client data, regulation, required action and a status dropdown.

**What works**

- The card is a good unit: client name + CIF, regulation title, required action (clamped to 3 lines), and a footer strip with responsible person, deadline and status. Overdue cards get a burgundy border and red shadow — the state is visible from across the room, which is what a triage queue needs.
- Filters and search are present and combined correctly (status × priority × text). The counts strip ("4 PENDIENTES / 1 EN CURSO / 0 COMPLETADAS") gives immediate queue health.
- The status change is optimistic (local state updates immediately, server PATCH follows) — the Linear-style "feels instant" pattern, already implemented. Keep it.
- Mobile cards are excellent: the action text is *not* truncated on mobile, the footer strip stays legible, and the overdue state survives the narrow layout.

**What doesn't**

- **Abbreviation soup.** Status labels differ between this page and the home page: here `Pdte. / Curso / Acl. / X`, in `TeamActions.tsx` `Pdte / Curso / Hecho / Desc`. "Acl." for *completada* and "X" for *descartada* are not words a non-technical user will decode. The priority filter mixes languages: "TODOS" for status-all but "ALL" for priority-all. The regulatory page then uses "TOD" (a truncation) for both. One glossary, used everywhere, is a must-do.
- **"5 DOCS" is the wrong noun.** The header counts matches as "Docs", the regulatory page counts regulations as "Docs", and the clients page counts clients as "Docs". Three different things, one label. Use *acciones*, *disposiciones* and *clientes*.
- **The modal is a dead end.** The detail modal (screenshot 04) shows the client, the regulation title, the required action and a status dropdown — and nothing else. It does **not** show *why* this client is affected (the AI impact analysis is the product's core value and it is invisible here), it does not link to the regulation (no boe.es link anywhere in the app — verified by grep), and it shows an internal database id ("ID NORMA: 3") that means nothing to a user. There is no next action: no "copy client email", no "open in BOE", no note field, no way to reassign. Compare Stripe's detail view: amount and status at the top, then a lifecycle timeline, then structured panels for every related object, everything copyable and linkable — "list to detail, detail links to detail". This modal is list-to-detail-to-nowhere.
- **No sorting control.** `fetchMatches` sorts server-side (priority, then deadline), which is a sensible default, but the UI offers no way to change it — no "nearest deadline first", no "by client", no "by assignee". At 200 clients the default order is the only order.
- **No bulk actions, no snooze.** A gestoría triages dozens of items each morning. There is no multi-select, no "mark all reviewed", and no snooze ("remind me about this on Friday") — the affordance Superhuman and Linear both treat as first-class for exactly this kind of queue. Today the only way to clear an item is to change its status, which conflates "I've dealt with it" and "not now".
- **No keyboard path.** There are no keyboard shortcuts anywhere in the app (verified by grep: no `keydown` handling, no `⌘K`). For a triage queue this is the single biggest speed gap. Linear's whole product thesis is that triage must be operable from the keyboard — `J`/`K` to move, single keys to accept/decline/snooze, `⌘K` for everything else — because mouse-only triage of 30 items a day is slow enough that people stop doing it.
- **Loading and no-results states are bare.** Loading is a pulsing one-liner ("Recuperando Acciones…"); no-results is a single shouty line ("SIN RESULTADOS · EL REGISTRO NO ARROJA COINCIDENCIAS") with no recovery guidance — no "clear filters" action, no hint about what to adjust. Contrast Notion's empty states: one clear action, human-voiced copy, and (for no-results) specific suggestions for what to change.

### 1.4 Regulatory archive — `/regulatory` (screenshot 05)

**Layout:** header with impact count + disabled sync button; date navigation (`[-]` date `[+]`, "HOY" link); section filter (I/II/III) and priority filter; 2-column card grid with section badge, BOE reference, department, title, AI summary, and a meta footer (published / in force / deadline / affected sectors).

**What works**

- The card footer is a good "at a glance" strip: published, in-force and deadline dates plus affected-sector scope, all in one row.
- Day-stepping with `[-]`/`[+]` plus a "HOY" reset is the right control for a daily publication. The date picker caps at today, which is correct (the BOE does not publish in the future).

**What doesn't**

- **Section I badges are invisible — a real bug.** `SECTION_STYLES` for section I sets both `text-text-primary` (black text) and `text-bg-elevated` (white text) plus `bg-text-primary` (black background). In the rendered page the black text wins: the three section-I cards show a solid black rectangle where "SR.I" should be. Sections II and III render correctly. Fix: one text-colour class only.
- **The date input shows US format.** In the screenshot the native date input reads "12/15/2026" (mm/dd/yyyy) despite `lang="es"` and an otherwise Spanish UI. Native inputs follow the browser locale, so this will vary by user; a Spanish gestoría will mostly see dd/mm/yyyy, but it is not guaranteed. Render the chosen date in an explicit Spanish format next to the input ("lunes, 15 de diciembre de 2026" already exists as `displayDate` — it is computed but never rendered on this page).
- **`[-]` and `[+]` are cryptic.** Two 9px buttons labelled with brackets. They step the day, but nothing says so. Use "‹ Día anterior" / "Día siguiente ›" or at minimum `aria-label`s and a tooltip.
- **Filter labels are truncated to meaninglessness.** "TOD / ALR / MED / BAJ" — these are the matches page's full labels ("TODOS / ALTA / MEDIA / BAJA") squeezed until they break, and "informativa" is missing entirely from this page's priority filter (it exists in the type). Fix the layout so labels fit instead of abbreviating them into noise.
- **"SINC: AUTOMÁTICO" is a dead button.** It is `disabled`, with no tooltip, no last-sync time, no state. It communicates nothing except that something is automatic. Either show "Actualizado hoy a las 07:45" (real data) or remove the button.
- **Cards are not clickable.** `RegulatoryCard` has no `onClick` and no link. A user who wants the full text of a regulation has no path from this card to boe.es, and no way to see which of their clients it affects from here. The archive is a reading room with no doors.
- **"AFECCIÓN: CNAE X3" says nothing.** The count of affected sectors without naming any of them is not actionable. Show the first sector name, or the count of *affected clients* — the number the user actually cares about.
- **Search is missing.** The matches and clients pages have search; this page has filters but no text search, even though the filtering code already supports it (the `filtered` computation checks title/summary/department/boeRef — the input just isn't rendered). The search box exists in the component's logic but not in its UI.

### 1.5 Client portfolio — `/clients` (screenshots 06, 07)

**Layout:** header with count + "[+] NUEVO" button; search + entity-type filter pills with counts; card grid (avatar initials, name, CIF, zona/fiscalidad/convenio, CNAE chips, Modificar/Eliminar footer); click "NUEVO" → form modal (CIF, name, entity type, tax regime, provincia, CCAA, convenio, employees, CNAE codes).

**What works**

- Filter pills with counts ("TODOS (10) / S.L. (6) / …") are the best filter pattern in the app — the count tells you what you will get before you click. Reuse this pattern on the matches page.
- The delete confirmation is properly scary ("!! PELIGRO", "No se admiten reversiones") — appropriate for a destructive action on a client's record.
- The empty state exists and has a CTA ("[+] Añadir Entidad"), which is better than a bare table.

**What doesn't**

- **Client names truncate mid-word.** At 4-across, the serif uppercase names clip at the card edge: "CONSTRUCCIÓ PÉREZ E…", "COOPERATIVA AGRÍCOLA…", "ACADEMIA DE IDIOMA…". `line-clamp-2` on a 24px uppercase serif in a ~250px card is too tight. Either drop to 3-across at this breakpoint, reduce the name size, or let names wrap to two full lines.
- **Cards show no regulatory state.** A client card shows static profile data (zona, fiscalidad, convenio, CNAE) but nothing about the client's *current* situation: no active-match count, no nearest deadline, no "affected by today's BOE" flag. From this page you cannot tell which of your 200 clients needs attention. The portfolio is a directory when it should be a workload view — one badge per card ("2 acciones · vence 18 dic") would fix it.
- **The CNAE field is a raw text box.** The new-client form asks for "CÓDIGOS CNAE — 6200, 6900 / SEPARAR CON COMAS". CNAE codes are the single most important input in the product — matching quality lives or dies on them — and the form offers no lookup, no suggestions, no validation feedback. The repo already contains the official CNAE 2025 hierarchy (`public/cnae-nodes.xml`, 313 KB) and a `cnae_lookup` module; the frontend simply doesn't use it. A searchable CNAE picker (type "hostelería" → pick 5610) is the highest-leverage single control in the product.
- **"CREAR EXPEDIENTE" is the wrong verb.** The submit button for creating a *client* says "create case file". Vocabulary matters for trust with non-technical users; it should say "Guardar cliente" / "Añadir cliente".
- **No bulk import.** Onboarding a gestoría means entering ~200 clients. One-by-one through a 9-field modal is a multi-hour task and the main reason a pilot would stall. A CSV import (CIF, nombre, CNAE, provincia…) with a preview-and-confirm step is an onboarding must-have, not a nice-to-have. Notion's lesson applies here: the empty state should be the onboarding — the current empty-state copy ("La base de datos actual carece de expedientes a monitorizar. Ingrese los perfiles corporativos para activar el motor regulatorio.") is formal to the point of unreadable, and offers no import path.
- **Delete is given equal weight to Edit.** Every card footer shows "Modificar | Eliminar" side by side, Eliminar in red. A destructive action should not sit at the same visual level as the safe one on every card; move it into the edit modal or behind a menu.
- **"BUSCAR [CIF, NOMBRE, RED...]"** — "RED" is unexplained (probably a leftover). Search placeholders should list what is actually searchable.

### 1.6 Login — `src/app/(auth)/login/page.tsx` (screenshot 01)

**What works:** clean, on-brand, centred card with the hard shadow; clear primary button; link to registration.

**What doesn't**

- **Labels read like variable names:** "IDENTIFICADOR_EMAIL" and "CLAVE_ACCESO" (underscores, shouting caps). Non-technical users read "Correo electrónico" and "Contraseña". The editorial mono style can stay; the programmer vocabulary should go.
- **No password recovery.** There is no "¿Olvidaste la contraseña?" link. Supabase supports password reset; a locked-out gestoría admin currently has no self-service path.
- **No show/hide password toggle**, no remember-me, and the error message ("CREDENCIALES DENEGADAS. VERIFIQUE IDENTIDAD.") is accusatory and unhelpful. Say what to do next ("Comprueba el correo y la contraseña, o restablece la contraseña").

### 1.7 Cross-cutting issues

- **Microcopy is inconsistent everywhere.** Three pages use three vocabularies for the same things (see §1.3). The product speaks in abbreviations (PDTE., ACL., TOD, ALR, REQ., RES., RED) that save pixels and cost comprehension. For non-technical users, plain words beat short words.
- **Small mono text fails contrast.** Measured: `--color-text-muted` `#8A8A8A` on `#F4F4F0` = **3.13:1**; warning gold `#B8860B` on `#FFFBF0` = **3.15:1**. Both fail WCAG 2.1 AA (4.5:1) for the 9–10px labels they are used on. Secondary `#555555` (6.76:1) and danger `#800020` (9.88:1) pass. Darken the muted grey to ~`#6B6B6B` and the warning text to a darker bronze for small sizes; keep the lighter tones only for large display text.
- **No global search, no command palette, no keyboard shortcuts.** Verified by grep: zero `keydown` handlers, no `⌘K`. Every page has its own local search; there is no way to jump to a client, a match or a regulation from anywhere, and no way to work a queue without the mouse.
- **No pagination or virtualisation.** All three list pages render every filtered item in the DOM. With 200 clients and a busy BOE day that is hundreds of cards. It works in the mock (10 clients) and will get slow and unscrollable at real scale. Server-side pagination or at least a "load more" is needed before the first real gestoría.
- **Silent failures.** Every data fetch has `catch { // silently fail }`. If the API is down, the matches page shows the no-results state and the user concludes there is nothing to do — the most dangerous possible misreading for a compliance product. Errors must be visible and distinct from "no data".
- **Dead code.** `src/components/MatchesTable.tsx` and `src/components/RegulatoryItemsTable.tsx` are imported nowhere (verified by grep). An earlier table-based design was abandoned for cards and the components were left behind. Delete them, or the next redesign will edit the wrong file.
- **No skip link, no breadcrumbs.** `layout.tsx` has no skip-to-content link; the nav has no sense of "you are here" beyond an underline. Minor, but cheap to fix.

---

## 2. Principles that matter most for *this* product

These are not generic UX advice. They follow from who uses this tool and how: gestoría staff, mostly non-technical, opening it first thing in the morning, triaging a queue of regulatory actions under time pressure, where a missed deadline is a compliance failure for a client.

1. **The morning has a job: triage to zero.** The product's core loop is Superhuman's inbox loop, not a reporting dashboard's: open → see what needs you → decide each item → reach zero. Every design decision should be judged by "does this make the morning queue faster to clear?" Linear's formulation is the sharpest: *capture must be frictionless, and structure must be imposed later, deliberately, by a human review step.* Here the machine does the capture (BOE → matches); the human does the review. The interface's job is to make the review step as fast as possible: keyboard-operable, one decision per item, snooze as a first-class outcome alongside done/dismissed.
2. **Show what the user needs to act, not everything that exists.** Stripe's dashboard principle, and the one most worth stealing: Stripe optimises for *decision speed*, not comprehensiveness — the home screen shows the metrics that change behaviour, navigation maps to jobs-to-be-done (Payments, Payouts, Disputes), and colour is rationed so that when something lights up it means something. La Mesa already rations colour well (burgundy = overdue, gold = due soon, everything else ink). The next step is rationing *information* the same way: the home page should not show all regulations; it should show the ones that create work.
3. **Answer first, evidence second.** NN/g's dashboard structure: lead with the answer, then the evidence. The match modal currently shows the action but not the *reason* — the AI's "why this client, why now" is the answer, and it is buried in the pipeline. Surface it: one or two sentences of impact rationale, the obligation, the deadline, the risk of inaction — then the link to the source.
4. **One glossary, in plain Spanish.** Non-technical users should never have to decode abbreviations. If a label needs a tooltip to be understood, the label is wrong. This is the cheapest fix in the review and the one with the highest return for this audience.
5. **Empty, loading and error states are the product for new users.** Stripe's design notes and the empty-states research agree: first impressions happen in empty states. A new gestoría's first week *is* empty states (no clients yet, no matches yet, BOE days with nothing relevant). Each one should teach the next step — ideally with a sample or an import — not just report absence.
6. **Trust is built by freshness and provenance.** A compliance tool that silently shows yesterday's data is worse than one that shows nothing. Every number needs a "last updated" and every regulation needs a source link. This is also a legal-trust issue: a gestoría acting on a summary needs to be able to open the original BOE text in one click.
7. **Density is fine; clutter is not.** Data-dense B2B products (Stripe, Linear, Datadog) work because structure does the organising: fewer columns by default, sticky headers, right-aligned numbers, consistent formats, density the user can choose. La Mesa's card grid is the right instinct for a triage queue, but at 200 clients the card grid needs the table's virtues too — sortable columns, compact density, and a list view as an alternative.

---

## 3. Prioritised improvements

### Must-do (before the first pilot gestoría)

| # | Improvement | Page | Reference |
|---|---|---|---|
| M1 | **Fix the invisible section-I badge** — remove the conflicting `text-text-primary` class in `SECTION_STYLES` so "SR.I" renders. One-line fix, currently a legibility bug on the most common section. | Regulatory | — |
| M2 | **Make urgent rows clickable** — urgent banner rows and team-action rows should open the match detail (or navigate to `/matches` with the item selected). The home page's top content is currently a dead end. | Home | Stripe: list → detail → related detail |
| M3 | **One glossary, plain Spanish** — replace `Pdte./Acl./X/TOD/ALL/ALR/REQ./RES./RED` with full words used identically on every page (`Pendiente / En curso / Completada / Descartada`; `Todos`; `Acciones requeridas`). Fix "5 DOCS" → "5 acciones" / "6 disposiciones" / "10 clientes". | All | Stripe: microcopy carries trust; NN/g: labels must be self-evident |
| M4 | **Fix contrast on small mono text** — darken `--color-text-muted` (`#8A8A8A` → ~`#6B6B6B`, 3.13:1 → 4.5:1+) and warning text on light backgrounds. The 9–10px labels are the product's main navigation aid; they must pass WCAG AA. | All | WCAG 2.1 AA; Stripe: accessibility by default |
| M5 | **CNAE picker in the client form** — searchable picker over the official CNAE hierarchy the repo already ships (`public/cnae-nodes.xml` + `cnae_lookup`). Typing "hostelería" should offer 5610. This is the highest-leverage control in the product: matching quality depends on it. | Clients | Todoist: natural-language capture — make the hard field easy |
| M6 | **CSV import for clients** — import with preview-and-confirm. Without it, onboarding 200 clients is hours of manual form-filling and the pilot will stall. Put the import CTA in the empty state. | Clients | Notion: the empty state is the onboarding |
| M7 | **Show the "why" in the match modal** — impact rationale (why this client), specific obligation, deadline, non-compliance risk, and a link to the BOE source. Remove the internal "ID NORMA: 3". The AI analysis is the product's differentiator and it is currently invisible at the moment of decision. | Matches | Stripe: detail page lays out the complete story; Intercom: sidebar context before replying |
| M8 | **Stop showing fabricated trends** — remove the hardcoded `'+3 VS AYER'` / `'+5 NUEVOS'` chips from `StatsRow` until `fetchStats` computes real comparisons (vs yesterday, vs last week). | Home | Stripe: every number next to a real comparison; NN/g: give every number a comparison — a *real* one |
| M9 | **Surface errors, never silently fail** — replace `catch { // silently fail }` with a visible error state distinct from "no results". A compliance tool that shows an empty queue when the API is down is dangerous. | Matches, Regulatory, Clients | NN/g: design all five data states (loading, empty, partial, stale, error) |
| M10 | **Last-sync timestamp + source links** — "Actualizado hoy 07:45" in the header or near the stats; every regulation card links to boe.es. Replace the dead "SINC: AUTOMÁTICO" button. | Home, Regulatory | NN/g: show data freshness honestly; Stripe: everything linkable |

### Should-do (first month after pilot starts)

| # | Improvement | Page | Reference |
|---|---|---|---|
| S1 | **Keyboard-first triage** — `J`/`K` to move between matches, `1/2/3/4` or single keys to set status, `H` to snooze, `⌘K`/`Ctrl+K` command palette (jump to client/match/regulation, run any action by name). Start with the matches page; the palette can be built on `cmdk`, the same primitive Linear, Vercel and Raycast use. Show shortcuts in a `?` overlay so non-technical users discover them gradually. | Matches, all | Linear: keyboard-first triage; Superhuman: J/K + E/H + ⌘K; Raycast: action panel per row |
| S2 | **Snooze as a first-class outcome** — "recordar el viernes" on a match, so "not now" doesn't have to become "done" or "dismissed". Snoozed items resurface automatically. | Matches | Superhuman: snooze keeps the queue clean without losing track; Linear: `H` snooze in triage |
| S3 | **"My actions" view** — a personal queue (assigned to me, sorted by deadline) alongside the team view. The home page groups by person but there is no "what do *I* do today" view; Todoist's Today view and Linear's "My Issues" (`G then M`) are the model. | Home, Matches | Linear: My Issues; Todoist: Today view |
| S4 | **Saved views + visible active-filter chips** — let users save "Overdue + alta, assigned to me" as a named view, and show every active filter as a removable chip with a "clear all". Currently filters reset on every navigation. | Matches, Regulatory | Linear: saved views; NN/g: show active filters as removable chips |
| S5 | **List/table view alongside cards** — a compact, sortable table (client, regulation, deadline, priority, assignee, status) for the 200-client reality, with density choice (compact/comfortable). Cards are good for 5 items; a table is what scales. Keep cards as the default; add the toggle. | Matches, Clients | Stripe: the main column is almost always a table; B2B data-pattern guidance: fewer columns by default, sortable, sticky headers |
| S6 | **Bulk actions** — multi-select matches (checkbox or `X` key, Linear-style) to reassign, snooze or mark done in one go. | Matches | Linear: `X` to select, then bulk actions; Superhuman: multiselect |
| S7 | **Regulatory cards link out and link across** — each card links to boe.es and to "X clientes afectados" (the matches for that regulation). Search box on the archive page (the filter logic already exists; only the input is missing). | Regulatory | Stripe: detail links to detail |
| S8 | **Client cards show workload** — "2 acciones · vence 18 dic" badge, and a filter for "clients with overdue actions". The portfolio becomes a workload view, not just a directory. | Clients | Intercom: contact sidebar shows history and open items at a glance |
| S9 | **Mobile: show all highlights, fix the nav** — the `hidden sm:block` rule in `RegulatoryHighlights` hides all but the last highlight on mobile (the *least* prominent one). Show the top 2–3 instead. Also: the mobile nav scrolls with no affordance that "Clientes" exists off-screen, and the user menu (identity + Salir) is `hidden` below `md` — there is no way to sign out on mobile. | Home, all | — |
| S10 | **Onboarding: guided first run** — after registration: 1) import clients (CSV or sample data), 2) see a sample morning briefing with the sample portfolio, 3) first real BOE digest. Time-to-first-value should be minutes, not a blank form. | Clients, Home | Todoist: account to first captured task in under 60 seconds; Notion: intent question routes you to the right templates |

### Nice-to-have (later)

| # | Improvement | Page | Reference |
|---|---|---|---|
| N1 | **"Next action" button in the header** — a single primary action on the home page ("Revisar 4 pendientes") that jumps to the filtered queue. | Home | NN/g: one primary action in the header |
| N2 | **Progressive disclosure in the match modal** — summary first, full AI analysis and full regulation text one click deeper, rather than everything or nothing. | Matches | NN/g: progressive disclosure |
| N3 | **Per-client timeline** — on the client detail, a history of regulations that affected them and actions taken. Builds the "we never miss anything" story for the gestoría to show *its* clients. | Clients | Stripe: lifecycle timeline on the detail page |
| N4 | **Digest email preview in-app** — show the morning email digest as it will arrive, so staff trust what clients receive. | Home | — |
| N5 | **Density toggle + dark mode** — compact/comfortable density (standard in data tables); the editorial palette would translate well to a dark "evening edition", but only after the core loop is solid. | All | B2B data-pattern guidance: let people choose density |

---

## 4. Things NOT to copy from the reference sites — and why

- **Linear's keyboard-only culture.** Linear is keyboard-first to the point of hostility for new users (one benchmark notes "keyboard-first is hostile to non-technical users"). La Mesa's users are gestoría staff, not developers. Copy the *option* of keyboard triage and the `⌘K` escape hatch, but never require it: every action must remain obvious and clickable, with shortcuts as a accelerant, not a gate.
- **Notion's blank canvas.** Notion's flexibility is its intimidation problem: new users stare at a blank page with no idea what to do. La Mesa should stay opinionated — a fixed morning flow, a fixed queue — and never offer a blank workspace to configure.
- **Todoist's Karma/gamification.** Points, streaks and levels for completing compliance tasks would trivialise the work and, per one 2026 review, "feels out of place for business use". The motivation here is "nothing missed", not a score.
- **Superhuman's 30-minute human onboarding call.** Superhuman onboards with a one-to-one video call. That works at $30/month for email obsessives; it does not scale to selling a €49–99/month tool to hundreds of gestorías. The onboarding must be self-serve (CSV import + sample data).
- **Stripe's monochrome minimalism as a whole.** Stripe's restraint is right, but La Mesa's editorial identity — serif headlines, burgundy, hard borders — is a genuine differentiator in a market of grey SaaS. Don't sand it down to look like Stripe; borrow Stripe's *information discipline*, not its palette.
- **Intercom's tiered-inbox complexity.** Intercom's team inboxes, routing rules and SLA policies are powerful and heavyweight. La Mesa needs assignment + a personal queue, not a routing-rules engine. Add complexity only when a gestoría with 20 staff asks for it.
- **Raycast's deep nesting.** Raycast's action panel is powerful and undiscoverable — new users never find it. Any command palette in La Mesa needs a visible trigger (a search field in the header showing `⌘K`) and a `?` shortcut sheet, not hidden depth.

---

## 5. Bugs and code notes found during the review

1. **Section-I badge invisible** (`regulatory/page.tsx`, `SECTION_STYLES['I']`): conflicting `text-text-primary` + `text-bg-elevated` classes → black text on black background. Visible in screenshot 05.
2. **Mobile highlights show only the last item** (`RegulatoryHighlights.tsx`): `hidden sm:block` on all but the final highlight means mobile users see one regulation — the last in the list, not the most important. Visible in screenshot 08.
3. **Hardcoded fake trends** (`StatsRow.tsx`): `'+3 VS AYER'`, `'+5 NUEVOS'` are literals, not data.
4. **Dead components**: `src/components/MatchesTable.tsx` and `src/components/RegulatoryItemsTable.tsx` are imported nowhere. Delete or reuse.
5. **Mock data is stale** (`src/lib/mock-data.ts`): dates from March–July 2026. Any demo in December renders everything overdue. Regenerate mock dates relative to "today" (as done in the screenshot harness) or, better, generate them dynamically.
6. **README is out of date** on the design system (says indigo/amber; code is editorial/alabaster/burgundy).
7. **The dark ⊕ filler cell** in `TeamActions.tsx` (odd group count) reads as a broken card.
8. **`fetchClients` has no mock fallback** (`queries.ts` returns `[]` when there is no DB), so the clients page shows the empty state in any demo without a database — unlike matches/regulatory, which fall back to mock data.
9. **No `aria-label`s on icon-only controls** (`[-]`/`[+]` day steppers, the `[X]` close buttons are text, which is fine, but the steppers are not).
10. **The "N" circular button** visible at the left edge of several screenshots is the Next.js dev-tools indicator — not part of the product, ignore it.

---

## Sources consulted

- **La Mesa repo (read directly):** `dashboard/src/app/page.tsx`, `matches/page.tsx`, `regulatory/page.tsx`, `clients/page.tsx`, `(auth)/login/page.tsx`, `components/{Navbar,UrgentBanner,StatsRow,TeamActions,RegulatoryHighlights,PriorityBadge,MatchesTable,RegulatoryItemsTable,ClientFormModal,UserMenu,Footer}.tsx`, `lib/{queries,auth,db,mock-data}.ts`, `middleware.ts`, `app/globals.css`.
- **Linear** — Linear Method / triage model and keyboard-first design (foolscap Linear review; Linear keyboard-shortcut guides; Linear concepts docs).
- **Stripe Dashboard** — "Trust Through Clarity" breakdown (925studios.co); Stripe design-system skill (clarity over decoration, product-UI density rules, empty/loading states); Stripe detail-view drill-down pattern (dezzayn.com).
- **Intercom** — team inboxes, tiered/regional/channel structures, assignment and SLA concepts (intercom.com help articles).
- **Todoist** — natural-language Quick Add, Today view, Karma, onboarding speed (2026 reviews).
- **Notion / empty states** — empty states as onboarding surfaces (saasui.design); empty-state patterns audit across 10 enterprise systems (northbase.design); Notion onboarding critique.
- **Superhuman** — split inbox, keyboard triage, snooze, command palette (2026 reviews).
- **Raycast / Vercel / command palettes** — command-palette anatomy and the eight forgotten states (setproduct.com); `cmdk` as the shared primitive (codingdunia.com).
- **Dashboard principles** — Nielsen Norman Group via better-design.com, spaceberry.foundation, uxpickle.com, hatypo.studio: one question per view, lead with the answer, 5–7 metrics max, every number needs a comparison, design all five data states, show freshness honestly, progressive disclosure, colour as meaning never as the only meaning.
