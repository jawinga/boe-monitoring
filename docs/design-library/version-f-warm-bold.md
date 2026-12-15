# Version F — Warm Bold (terracotta paper)

**Who it is for.** The gestoría owner or office manager who wants the tool to feel like a welcoming client portal rather than a regulatory newspaper: warm, human, client-card-led, with the morning briefing opening on "who needs us today" instead of "what the BOE published". It suits teams that talk to clients all day and want a friendly, confident surface they can screen-share without apology.

**What it sacrifices.** Information density and the editorial authority of Version A: large type, rounded colour blocks and generous spacing mean fewer rows per screen, so heavy triage is slower than in the dense, keyboard-first direction (Version B). Colour carries meaning (terracotta = urgent/active, ochre = due soon, sage = done), so it leans on colour more than a monochrome system and keeps a text label next to every colour block. The table view stays available but is visually secondary to the cards.

## System (all new — no editorial tokens)

| Role | Value |
|---|---|
| Paper | cream `#FBEFDD`, sand `#F4DFC2`, warm-white cards `#FFF9F0` |
| Text | cocoa `#3B1A10`, roasted `#6A4333`, clay `#7C5645` (≥ 5.4:1 on cream) |
| Brand blocks | terracotta `#C9532B`, deep terracotta `#A8411F`, ochre `#EFAE2E`, peach `#F7C9AA`, butter `#FCE3A0`, sage `#CFD8A0`, olive `#5A6B1E` |
| Display type | Bricolage Grotesque 800 (rounded grotesque, tight tracking) |
| Body type | Figtree 400–700 (no monospace, no all-caps labels) |
| Shape | 2rem–2.5rem radii, pill buttons and chips, soft warm shadows, no black borders |

## Implementation notes

- Semantic token names are unchanged so shared components keep working; every value is new (`dashboard/src/app/globals.css`).
- Home: terracotta hero with the day's real counts, four colour-block stats (real numbers only, no trend chips), urgent groups, client cards (`ClientBriefing`), team tasks, BOE highlights.
- Matches: same behaviour as main (Mis acciones/Equipo, saved views, chips, J/K, ⌘K, bulk actions, table toggle); restyled cards; the detail modal leads with "Por qué le afecta", closes with Escape, and every action has a visible button.
- Clients: cards show workload ("2 acciones · vence 18 dic") with "Ver acciones" deep-linking to the queue via `?search=`.
- Copy: Pendiente / En curso / Completada / Descartada, Todos/Todas, "5 acciones"; informal "tú".
- Load failures keep their own visible state ("No se han podido cargar…" + Reintentar), distinct from empty states.

## Reference study (competitor screenshots)

Studied `docs/competitor-comparison/screenshots/04-stripe-home.png`, `05-stripe-billing.png` and `07-notion-product.png` for structure and whitespace only (no terracotta reference exists; palette stays as briefed):

- Stripe home: a very large two-tone headline (strong lead, softer continuation) → the briefing hero.
- Stripe billing: the recommended plan card gets a thick coloured top edge → the most urgent client card gets a terracotta top edge.
- Notion: centred-feeling oversized tight-tracked headline, dark primary pill + soft secondary pill, rounded frames, lots of air → hero CTAs and block spacing.
