# Version C — Client-First Gestoría Portal

**Who it is for and what it sacrifices.** Version C is for the gestoría owner or account manager who thinks in *clients*, not in regulations: "¿a quién le toca hoy, y qué le digo?". Every screen leads with the client: the home is a morning briefing of client cards ("2 acciones · vence 18 dic"), the queue groups actions under each client, the client page opens a sheet with a per-client timeline and a drafted, editable, forwardable email per action, and the home carries an in-app preview of the morning digest (grouped by client, like Normalerta's email, but inside a panel you can act from). It sacrifices speed for the person who triages regulation by regulation: there is no dense table, no J/K/⌘K keyboard loop (everything is clickable, shortcuts are not a gate and none are added yet), no bulk actions, and the regulatory archive is deliberately secondary. The big trend/metric tiles of the old home were dropped in favour of real per-client figures only; nothing is estimated or invented.

## What changed
- **Hoy** (`/`): client briefing cards by urgency, digest preview with copy button, BOE headlines, last-sync time. Counts are real (open actions, clients with actions, disposiciones today).
- **Acciones** (`/matches`): grouped by client (toggle "Por cliente / Lista"), workload chip per client, `?cif=` deep link, drafted email inside the action detail (edit, copy, open in mail app), Escape closes the detail.
- **Clientes** (`/clients`): workload chip on every card, sort by urgency, filters "Con acciones" / "Con plazo vencido", side sheet with profile + timeline + email drafts. Delete moved into the sheet. `?cif=` opens a client directly.
- **Disposiciones** (`/regulatory`): search box added, "N clientes afectados" with links to each client, "Informativa" priority filter, labelled day steppers and visible date.
- Plain Spanish: Pendiente / En curso / Completada / Descartada, Todos, "5 acciones".
- Failures: if the actions (or affected clients) cannot be loaded, the UI says so with "Reintentar"; it never shows "0 acciones" or an empty list in their place.
- Demo data deadlines are relative to today; a client with two open actions and a completed one is included so the timeline is demoable.

## Not done / known limits
- The clients API has no creation date for matches, so the timeline is ordered open-first by deadline, then closed; it is not a true chronological log.
- The email draft has no recipient (client email is not in the data model); "Abrir en mi programa de correo" opens a blank-recipient draft.
- Pricing story (€49–99 vs €3–7) is not in the product; this was in the brief but not in the issue's deliverables.
- Home data comes from `lib/queries.ts`, which falls back to mock data on a database error (existing behaviour, shared with Version A); the client-side pages show visible errors.

## Visual identity

Version C has its own look, deliberately unlike the editorial system of Version A: sand/cream surfaces, terracotta brand, deep-teal for "completada", Nunito throughout (rounded, friendly), pill navigation, soft rounded cards with diffuse shadows, and a coloured initials avatar per client (colour derived from the CIF in `components/ClientAvatar.tsx`). Tokens live in `dashboard/src/app/globals.css`. Legacy utility classes are softened there (rounded borders, sentence case, no hard shadows) so modals and forms follow the same look.

## Visual references (docs/competitor-comparison/screenshots)

- `04-stripe-home.png`, `05-stripe-billing.png`: a large, light-weight, two-tone headline (dark lead, muted continuation), a soft ribbon of colour, a hairline-bordered frame, and plan-style cards with a coloured top bar. Used for the Hoy hero and the client briefing cards.
- `07-notion-product.png`: centred calm hero, a solid dark pill as the main button with a soft pill beside it, and a quiet navigation with no container. Used for the hero buttons and the navbar.
