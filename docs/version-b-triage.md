# Version B — Triage Command Centre

**Who it is for and what it sacrifices.** Version B is for the gestoría's daily operators — the two or three people who process the morning's BOE fallout across 100–200 clients and want to clear a queue fast, Linear/Superhuman-style. It is dense (one row per action, a detail pane beside it), keyboard-accelerated (`J`/`K` to move, `P`/`E`/`C`/`D` for Pendiente/En curso/Completada/Descartada, `H` to aplazar, `⌘K`/`Ctrl K` palette, `/` search, `?` help), and built around personal queues (**Mis acciones**), saved views, bulk actions and a Lista/Tabla toggle with sortable columns. Every keyboard action also has a visible button; the keyboard is never required. What it sacrifices: the calm, editorial "front page" feel of Version A, a gentle on-ramp for occasional users such as the gestoría owner (the density and shortcut vocabulary have a learning curve), and card-style breathing room. Aplazar and custom saved views are stored in the browser only (not shared between team members or devices) until a server-side table exists; "Mis acciones" matches the logged-in user's name/email against the `assigned_to` text field, so it is only as reliable as that field. No trend data is shown — only counts that exist in the database.

## Where things are
- `dashboard/src/components/triage/MatchesTriage.tsx` — queue, views, bulk bar, keyboard, snooze, table toggle
- `dashboard/src/components/triage/MatchDetail.tsx` — detail pane
- `dashboard/src/components/CommandPalette.tsx` — Cmd+K (mounted in `Navbar`)
- `dashboard/src/lib/triage.ts` — shared labels, helpers, snooze/views storage
- Home (`app/page.tsx`), Archive (`app/regulatory/page.tsx`), Clients (`app/clients/page.tsx`) reworked to the same dense language.

## Visual system (Version B)

Version B has its own look, deliberately unlike Version A and the editorial dashboard: dark graphite surfaces (`#08090A`/`#101113`/`#141517`), 1px hairline borders and flat rows instead of cards, no shadows, Inter at 13–15px, JetBrains Mono for metadata, a single indigo accent (`#7C85F0`), priority as a coloured dot, and keyboard hints as `<kbd>` chips. Tokens live in `dashboard/src/app/globals.css`.

**Look (revised against the reference captures in `docs/competitor-comparison/screenshots/`).** From Linear (01–03): near-black graphite canvas, a left sidebar app shell with icon + label items, pill-shaped filter tabs with muted mono counts, white pill primary buttons, 1px hairline panels, and tiny uppercase mono captions. From Superhuman (08–09): split-inbox style tabs with counts and single-line rows (sender · subject · metadata) with a left accent bar on the selected row. No shadows anywhere, one indigo accent.
