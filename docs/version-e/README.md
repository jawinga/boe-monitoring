# Version E — Clean SaaS (Stripe light)

Lives under `/e` (`dashboard/src/app/e/`). Versions A–D and their routes are untouched; the only shared file edited is `globals.css`, where Version E's `--color-ve-*` tokens were *added* (nothing existing changed).

**Pages:** `/e` morning briefing · `/e/matches` queue + detail panel · `/e/regulatory` archive · `/e/clients` portfolio table + add/edit form.

## Look
- White background, 1px soft grey borders (`#E3E8EE`), rounded-2xl cards with a barely-there shadow, 48px tabular numerals, generous whitespace.
- ONE accent: indigo `#533AFD` (text/links use `#4B43D6` for 7:1 contrast). Priority and status are shown with indigo tints and grey, not a rainbow. The only other colour is a semantic red used strictly for overdue / errors.
- System sans-serif stack only. None of the editorial palette, no Cormorant Garamond, no offset shadows, no mono micro-labels. Styles are scoped under `.ve`, so they cannot leak into other versions.

## Rules honoured
- Plain Spanish: Pendiente / En curso / Completada / Descartada, Todos, "5 acciones", "Día anterior / Día siguiente".
- Every action is a visible button or link. J / K / Esc on the queue are optional accelerants.
- No invented numbers: home figures come from `fetchStats`; no trend chips. Last-sync time is shown only when the data has it.
- Errors are never shown as empty states: each page has a distinct red error card with "Reintentar"; empty states are dashed and say why.
- Match detail shows the "why", obligation, risk, deadline, boe.es link and "Copiar correo para el cliente".

## Who it is for, and what it sacrifices
Version E is for gestoría owners and new staff who want the product to be understood in five seconds: calm, familiar SaaS, big numbers, one colour, no learning curve. It is the easiest version to demo to a buyer. It sacrifices the editorial identity that makes Opeflux memorable ("the morning paper"), density (fewer rows per screen than a Linear-style queue, no bulk actions or saved views), and some power-user features of the main app: the CSV import and the "Mis acciones" / saved views are not rebuilt here (the *Importar CSV* button links to the existing import flow on `/clients`). It also looks like many other SaaS products, so brand differentiation has to come from the content, not the chrome.

## Known limits
- Not screenshot-tested in CI: the app needs Supabase auth + Postgres to render past `/login`; only type-check and `next build` were run.
- Match detail is a slide-over on the queue page (`/e/matches?m=<id>`), not a separate route, because the API has no get-by-id endpoint.
