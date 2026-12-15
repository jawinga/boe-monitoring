# Opeflux — Competitor comparison + design brief for Claude

**Date:** 15 December 2026 · **Repo:** `jawinga/boe-monitoring` (Opeflux)
**Purpose:** Pack to send to Claude so it can create different design versions for Opeflux.
**Status:** Browser-checked 15 Dec 2026, 20:34–20:38 CET — 8 inspiration sites + 3 competitors / official source visited on public pages only, no sign-in, no accounts created. Screenshots were captured in that browser session as references i1–i29 (see list below). They are in the browser session history, not yet saved as files in this workspace — see "Screenshots" section for the next step to export them.

## Opeflux — the product to design for

- Daily BOE ingestion, Claude extraction, two-stage matching to each gestoría client by CNAE sector, convenio, geography, entity type.
- Next.js dashboard: morning briefing (home), match triage queue, regulatory archive, client portfolio, email digest.
- Target: Spanish gestorías with ~200 clients. Users: gestoría staff, mostly non-technical, triaging dozens of matches first thing in the morning. A missed deadline is a compliance failure for a client.
- Current identity (keep as Version A, evolve in B/C): alabaster `#F4F4F0`, ink `#0A0A0A`, burgundy `#800020` (danger/overdue), forest green (success), goldenrod (due soon), Cormorant Garamond headlines, DM Sans body, Space Mono micro-labels, 2px borders, offset block shadows.
- Must-fix context from the UX review (`workspace/boe-ux-review/ux-review.md`): black-on-black Section I badge, urgent home rows not clickable, no CNAE picker (repo already ships `cnae-nodes.xml`), match modal hides the AI "why" and has no boe.es link, no keyboard triage / ⌘K, no CSV import, hardcoded fake trend chips (`+3 VS AYER`), small mono text fails WCAG AA (`#8A8A8A` on `#F4F4F0` = 3.13:1), silent `catch {}` failures.
- Plain Spanish glossary everywhere: Pendiente / En curso / Completada / Descartada, Todos, "5 acciones" not "5 Docs".

## Competitors — browser-checked 15 Dec 2026

### 1. Normio — https://www.normio.es/ / https://app.normio.es/
- Promise: "La normativa que te afecta, al instante." BOE + BOJA, daily automatic update.
- Pricing as shown on the site in the browser visit: Gratuito €0 (1 user, BOE and BOJA alerts, 3 sectors, daily summary, 30 days history); Pro €9/month (unlimited alerts, unlimited sectors, opposition monitoring, real-time alerts, full history); Gestoría €49/month (up to 20 users, multi-client panel, PDF report per client, multi-scope alerts, priority support).
- Platform features listed on the site (search + browser): 11 tools, AI search with official source always cited, sector alerts, fiscal calendar (46 AEAT + SS obligations, reminders 7 and 1 day before), VeriFactu monitor, RGPD/AEPD monitor, subsidies monitor by CCAA, convenios monitor, tax-form assistant, checklists, weekly Claude summary by sector. Hero figures shown: "+400 disposiciones/mes", "11 herramientas", "100% fuente oficial".
- Coverage: BOE + BOJA only. Ingestion times shown: BOE 08:15, BOJA 08:30, with a reading-time estimate of 5–15 minutes for the daily bulletin.
- Design observed: dark navy hero with orange/red accent, white rounded cards, modern sans typography. Search with filters by scope / sector / date, aid finder showing active aid, amount and deadline.
- App: https://app.normio.es/ is login-only (email + password, "Inicia sesión", "Regístrate gratis") — no dashboard panel was visible without signing in, and none was attempted.
- What Opeflux should borrow: time transparency ("BOE 8:15 · BOJA 8:30") and reading-time estimate; search with scope/sector/date filters and an aid card with amount + deadline; PDF report per client in the Gestoría plan.
- Where Opeflux should differ: Normio covers only 2 bulletins and shows no triage queue or per-client CNAE/convenio/geography matching; Opeflux must show matching per client and cover more bulletins, and keep its editorial alabaster/burgundy style against Normio's dark corporate navy.

### 2. Normalerta — https://app.normalerta.es/ (website and app are the same page)
- Promise: "El BOE, explicado por cliente, cada mañana." / "Cada mañana sabes a qué cliente le afecta el boletín de hoy."
- Pricing as shown: Básico €3/month up to 200 clients (all bulletins, daily email alert); Pro €5/month up to 500 clients (email + WhatsApp alert, 30-day trial); Premium €7/month up to 1,000 clients (all of the above, priority on new features). No permanence, cancel anytime. Priced by portfolio size, not seats. 30 days free, no card.
- Coverage: BOE, BOC, BDNS, BORME, BOCM, BOJA, DOGC (7 bulletins). Per-client and per-territory: each client only gets bulletins that affect them by comunidad.
- What it is: email-first, deliberately minimal. One morning email, not a dashboard to live in. Draft client email ready to forward, no noise (oppositions and third-party procedures filtered out), fiscal and labour included.
- Morning email example shown on the page (15/12/2026): subject "Boletines de hoy: afecta a 3 de tus clientes", header "Hoy afecta a 7 de tus clientes. Revisadas 187 disposiciones", then one section per client (e.g. "Bodega Viña Real, SL — Prioridad Alta — Fin plazo solicitud: 20 días hábiles", with "Qué hacer ahora", deadline and BOE links). The email IS the product — no dashboard preview was shown. It also offers a free demo without registration at /ayudas (choose a sector, see today's BOE/BDNS aids, with dates and awarding body).
- Design observed: dark navy hero, green buttons, light-blue pills listing the bulletins, white sections with cards, sans typography.
- What Opeflux should borrow: the morning-email structure — affected count + total reviewed at the top, then one section per client with priority, deadline chip and one concrete action; grouping by client instead of by regulation; a free no-registration tool (/ayudas) as an entry point.
- Where Opeflux should differ: Normalerta is email-only, with no triage queue, archive or portfolio; its stats are presented as estimates with a footnote — Opeflux must not imitate that, only real figures for the day. Its €3–7 price signals "cheap utility"; Opeflux must look like a professional team tool to justify €49–99/month in the pilot test.

### 3. Mi BOE (official) — https://www.boe.es/ / https://www.boe.es/mi_boe/
- Price: free; the official source. User: everyone.
- Design observed: yellow Government of Spain header, navy bar, serif headlines, dense text, three cards ("Consultar el diario oficial BOE", "Legislación", "Anuncios") and the day's summary in three sections (I. Disposiciones generales, II. Autoridades y personal, III. Otras disposiciones). Institutional and dated in feel. Summary for 15/12/2026 was visible.
- Mi BOE: free email alerts after registration; categories include Legislation; Appointments, oppositions and competitions; Contract announcements; Other thematic alerts; Notification announcements; Judicial edicts; Frequent searches; Alerts for updates to consolidated norms and electronic codes. The control panel requires sign-in — only the access page and subscription list were captured, no sign-in was attempted.
- What Opeflux should borrow: provenance — every match links to the specific BOE provision; the three-section summary as a model for ordering the briefing; the idea of following a consolidated norm and alerting on its updates.
- Where Opeflux should differ: the BOE publishes dense legal text unfiltered, with no per-client matching and no actionable deadlines; Opeflux must translate, not replicate — clear-language summary, "why it affects this client", deadline and action, in Opeflux's editorial alabaster/burgundy/forest style against the institutional yellow/navy.

## Inspiration — browser-checked 15 Dec 2026

### 1. Linear — https://linear.app/
- Steal: dense, legible triage rows — status dot + priority icon + ID + title + P1/P2 labels + assignee avatar + date. That is exactly the row Opeflux's match queue needs (status + priority + BOE ref + title + client + deadline). Visible shortcuts in the app footer (Cmd+K, Esc, 1–9 to change view), Inbox with a "2/2 selected" counter. Saved views and filters in the sidebar with counters; one calm working column, no decorative cards.
- Don't copy: dark-only aesthetic and low-contrast grey text, or developer jargon (sprints, cycles). Opeflux is light alabaster, editorial, in gestoría Spanish.

### 2. Stripe — https://stripe.com/es
- Steal: honest stats with context and no invented trends ("1,9 B US$ en volumen", "99,999 % de tiempo de actividad"). For Opeflux: "187 disposiciones revisadas hoy · 7 clientes afectados · 3 con plazo esta semana" — real figures for the day, no fake growth charts. Dense tables with search, date filters and segmented controls; a billing panel showing a payment timeline with status and next steps is the model for a regulation detail (publication → deadline → action). Big number, small label, comparison only when it exists.
- Don't copy: the pink-violet hero gradient or the breadth of product (dozens of products in the menu). Opeflux has four views and should look like it.

### 3. Notion — https://www.notion.com/ / https://www.notion.com/product
- Steal: calm editorial document — large serif headline, lots of white space, one idea per section; a model for the morning briefing and for each regulation's sheet. Database-style tables with visible properties (Status, Responsible, Date) and per-column filters — a direct model for Opeflux's regulatory archive. Sidebar + breadcrumbs + cover: the regulation reads as a document, not a form.
- Don't copy: the blank page with no opinion. Notion doesn't guide what to do first. Opeflux must impose an order (briefing → queue → archive) and never leave the user in front of an empty canvas.

### 4. Superhuman — https://superhuman.com/ / https://superhuman.com/mail
- Steal: Split Inbox — Important (12), Newsletters, Other, with counters. For Opeflux: queue split into "Hoy / Esta semana / Vigilar" with real counters. Speed as a measurable promise and an explicit shortcut list (E archive, H snooze…). Opeflux: measure "triage time" and show it. Batch processing / marking several items at once.
- Don't copy: the elitist positioning ($30/user/month, waiting list) or the email metaphors. Opeflux is a working tool for the whole team, not a club.

### 5. Todoist — https://www.todoist.com/es
- Steal: Today / Upcoming / Calendar views and P1–P4 priorities with coloured flags — a model for "due today / this week / no deadline" on matches. Saved filters and labels, and quick-add in natural language ("mañana a las 9"): for Opeflux, create a reminder or assign a match by typing one line. List/board toggle over the same queue without duplicating data.
- Don't copy: pastel illustrations, gamification (Karma, streaks) or the consumer tone. Triaging regulations is not a game or a shopping list.

### 6. Intercom — https://www.intercom.com/es-la
- Steal: three panels — queue on the left (conversations with status and owner), conversation in the centre, and on the right an AI panel proposing a draft with a confidence percentage and sources. That is the exact model for Opeflux: match queue | regulation and "why it affects" | draft client notice with BOE sources cited. Shared inbox with assignment, labels and "view closed conversations": the morning's work is shared, not individual. Suggested replies based on content, not generic.
- Don't copy: the chat-bubble branding, the "AI first" hype, or opaque pricing (everything is "talk to sales"). Opeflux must show its price and present AI as an assistant, not the protagonist.

### 7. Raycast — https://www.raycast.com/
- Steal: centred Cmd+K command palette with fuzzy search and actions in the footer with their shortcuts. For Opeflux, Cmd+K to jump to a client, a regulation or an action ("assign to María", "mark read"). Everything keyboard and speed; extensions presented as a grid of actions, not a marketplace. One screen, one gesture: open, type, run.
- Don't copy: dark-only mode, Mac-only focus, or an extensions-store complexity. Opeflux is web, light (alabaster) and with closed, understandable actions.

### 8. Attio — https://attio.com/
- Steal: client list like a spreadsheet with columns you understand at a glance — name + website, stage, score pill, owner (avatar), notes, last interaction. A direct model for Opeflux's client portfolio (add columns: CNAE, convenio, comunidad autónoma, pending matches). Client/person sheet (e.g. Sarah Johnson in the page) with timeline, notes and an email draft in the same panel — a model for Opeflux's client sheet (matching profile + regulation history + notices sent). Saved segments/lists with visible filters.
- Don't copy: the "revenue CRM with agents" hype or the overload of objects (companies, people, deals, lists). Opeflux: clients, regulations and matches, nothing more.

### Common thread
The queue is the product (Linear / Intercom / Superhuman), figures must be real for the day (Stripe, against Normalerta's estimates), the detail must explain the "why" with sources (Intercom / Attio), and the morning email must group by client with deadline and action (Normalerta) — but inside a panel with triage, not as the only channel.

## Comparison table (for Claude)

|  | Opeflux | Normio | Normalerta | Mi BOE |
|---|---|---|---|---|
| Price | Pilot test €49–99/mo | €0 / €9 / €49/mo | €3 / €5 / €7/mo by clients | Free |
| Coverage | BOE (BORME/regional later, only after a paying pilot) | BOE + BOJA | BOE + BORME + regional (BOJA, BOCM, DOGC…) | BOE |
| Matching | Per client: CNAE + convenio + geography + entity type, 2-stage | Per sector / per client (Gestoría) | Per client + territory | Keyword only |
| AI | Claude Sonnet extraction + impact rationale | Claude weekly sector summary + AI search | Not positioned as AI | None |
| Main surface | Dashboard: morning briefing + triage queue + archive + clients | Multi-tool platform + app | One morning email | Alerts / bulletin |
| Client email | Digest (in product) — drafted forwardable email is a gap to close | Email alerts with summary + source | Drafted email ready to forward — best in class here | None |
| Triage | Queue, status, deadlines, assignee — keyboard triage is the gap | Monitors / alerts | Email triage | None |

## Screenshots — browser session references i1–i29

Captured 15 Dec 2026, 20:34–20:38 CET, public pages only. No site blocked access and no capture failed; the only login-only views were Normio's app, Mi BOE's panel, and the paid dashboards of the inspiration sites (e.g. Stripe Dashboard), which were captured only through their public views.

- i1 Linear homepage, i2 Linear scrolled (issue list), i3 Linear homepage with app visible
- i4 Stripe homepage (Spanish version), i5 Stripe billing panel
- i6 Notion homepage, i7 Notion product page
- i8 Superhuman homepage (split inbox), i9 Superhuman Mail
- i10 Todoist homepage (Spanish)
- i11 Intercom homepage, i12 Intercom inbox
- i13 Raycast homepage, i14 Raycast scrolled (AI, extensions, clipboard)
- i15 Attio homepage, i16 Attio company list
- i17 Normio hero, i18 Normio features, i20 Normio pricing, i21 Normio app (login screen only)
- i22 Normalerta hero, i23 Normalerta email example, i24–i25 Normalerta features, i26 Normalerta plans, i27 Normalerta demo /ayudas
- i28 BOE homepage, summary 15/12/2026, i29 Mi BOE (alerts page)

**Important for sending to Claude:** these references live in the browser session history. They are not yet image files in this workspace, so Claude cannot see them from this file alone. Next step: ask the browser to export / download each view as a PNG into `workspace/boe-competitor-comparison/screenshots/`, or re-capture them as files. Until then, send Claude this file plus the written "steal / don't copy" notes above — those are specific enough to design from.

## Brief for Claude — create 3 different design versions

Use the Opeflux design tokens in `workspace/boe-design-library/design-tokens.md` and the UX review + implementation plan in `workspace/boe-ux-review/`. Keep plain Spanish, keep every action clickable (keyboard is an accelerant, never a gate), keep the M1–M10 must-dos fixed in every version. Do not invent trend data, do not show silent empty states for errors.

### Version A — Editorial Morning Paper (evolution of the current identity)
Keep alabaster/ink/burgundy, serif headlines, hard borders. Fix the bugs, make urgent rows clickable, add last-sync time + boe.es links, show the "why" first in the match modal, searchable CNAE picker, CSV import. This is the safe, on-brand version.

### Version B — Triage Command Centre (Linear / Superhuman direction)
Same data, faster loop: dense queue, J/K navigation, single-key status, H snooze, ⌘K palette, "Mis acciones" personal queue, saved views, bulk actions, sortable table toggle next to cards. Calmer colour, more whitespace, numbers right-aligned. Prove the morning can be cleared to zero in minutes.

### Version C — Client-First Gestoría Portal (Normio / Normalerta direction, but premium)
Lead with clients, not regulations: client cards show "2 acciones · vence 18 dic", per-client timeline, drafted forwardable email per match (Normalerta's best idea, done properly), morning digest preview in-app, pricing story visible in the product (why €49–99, not €3–7). Warm, trustworthy, less "developer tool", more "your gestoría's morning paper for each client".

For each version deliver: home/morning briefing, matches queue + match detail, regulatory archive, clients page — as working Next.js/Tailwind in the existing `dashboard/` structure, reusing the existing components where possible, with a one-paragraph note on who it is for and what it sacrifices.

## Sources
- Browser visit 15 Dec 2026, 20:34–20:38 CET: linear.app, stripe.com/es, notion.com, superhuman.com, todoist.com/es, intercom.com/es-la, raycast.com, attio.com, normio.es, app.normio.es, app.normalerta.es, boe.es, boe.es/mi_boe/
- Normio / Normalerta pricing also cross-checked by search 15 Dec 2026 (Normio €0/€9/€49, Normalerta €3/€5/€7)
- Opeflux UX review: `workspace/boe-ux-review/ux-review.md`
- Design library + tokens: Opeflux Design Library space, `workspace/boe-design-library/design-tokens.md`
