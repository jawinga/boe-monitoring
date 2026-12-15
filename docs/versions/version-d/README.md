# Version D — Midnight Ops (Linear dark)

Routes: `/d` (morning briefing), `/d/matches` (queue + detail), `/d/regulatory` (archive), `/d/clients`.
Everything lives under `dashboard/src/app/d/` and `dashboard/src/components/midnight/`; the theme is scoped to the
`.midnight` class (`app/d/midnight.css`), so Versions A, B and C render exactly as before.

## Who it is for, and what it sacrifices

Version D is for the gestoría's power users — the two or three people who clear the morning queue every day and
want to do it without touching the mouse: near-black canvas, one electric violet accent, Inter at 13 px, monospace
for dates, CIFs and BOE references, 36 px rows separated by 1 px rules, no cards and no shadows, and `kbd` chips
that teach J/K, 1–4, H, X, `/`, `G`+letter and ⌘K as you work (every one of them also has a visible button, so the
keyboard is an accelerant, never a gate). It sacrifices warmth and approachability: a dark, dense, technical screen
is harder for occasional or less technical staff and for partners who want a calm "morning paper", its small type
suits a fast reader better than a tired one, and it gives up the editorial identity (and the legibility of a light,
print-like page) that makes Version A feel like Opeflux's own product.

## What is real and what is not

- Figures on the briefing are the same real counts as the existing dashboard (`fetchStats`, `fetchMatches`): no
  trend chips, no estimates. "Sincronizado …" is the real latest ingestion time, or "sin sincronización registrada".
- Failures are shown, not hidden: briefing, queue, archive and client list render an error panel with a retry
  button; the "clientes afectados" / "acciones" columns show `—` plus a red notice if their stats call fails;
  mutations show an error toast and reload the list.
- When `DATABASE_URL` is not set the shell shows a `DEMO` banner (the shared queries fall back to mock data).
- Reused as-is: data layer (`lib/queries`, `/api/*`), `ClientFormModal` and `ClientImportModal` (re-themed through the
  token override + `.m-legacy` shim in `midnight.css`), `cmdk`.
- The one functional red (`--m-danger`) marks overdue dates and errors; the only brand accent is violet.

## Not in D (deliberately)

Saved views, the cards/table toggle, bulk reassign and the onboarding wizard from Version B are not ported; the queue
has status tabs, priority, "Mis acciones", overdue, search, sortable columns and bulk status/snooze.
