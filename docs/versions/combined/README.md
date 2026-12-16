# G + D combined

- `/g` — La Mesa (morning front door): one letter per open match, approve / "no aplica" / later.
- `/d/matches` — Midnight Ops dense queue behind it (sortable, keyboard-first). Each open row's detail links back to `/g?match=<id>`.
- Shared nav (Resumen, La Mesa, Acciones, Normativa, Clientes), user chip, and loading/error states in both rooms.
- State: both views write via `PATCH /api/matches`. Approve → `completada`, no aplica → `descartada`, later → `en_curso` (if pendiente). In demo (no DB) mode changes are held in server memory (`queries.ts`) so both views agree until restart.
- Fix: empty `assignees` list means "no filter" in `inMemoryMatches` (/matches showed 0 items in demo mode).
- `/g` keeps its paper / Fraunces / red-sello identity; `/d` keeps near-black + violet.
