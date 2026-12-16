# La Mesa (`/g`)

- `/g` — La Mesa (morning front door): one letter per open match, approve / "no aplica" / later.
- Shared nav (Resumen, La Mesa, Acciones, Normativa, Clientes) and user chip.
- State: approve → `completada`, no aplica → `descartada`, later → `en_curso` (if pendiente) via `PATCH /api/matches`. In demo (no DB) mode changes are held in server memory (`queries.ts`).
- The former `/d` (Midnight Ops) variant was retired; the main app pages (`/matches`, `/regulatory`, `/clients`) use the La Mesa design system.
