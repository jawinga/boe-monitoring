> **Superseded.** The design system is now **La Mesa**; see [design-system.md](design-system.md). This file documents the old editorial/brutalist tokens, which stay in `globals.css` only until each page is migrated.

# La Mesa — Design Tokens

Source of truth: `dashboard/src/app/globals.css` in `jawinga/boe-monitoring`, as reviewed in
`~/workspace/boe-ux-review/ux-review.md` (15 December 2026). Design language: **Editorial /
Luxury Utilitarian**. Hard edges everywhere (no border radius), 2px borders, offset block shadows.

## Surfaces

| Token | Value | Usage |
|---|---|---|
| `--color-bg-primary` | `#F4F4F0` (Alabaster) | Page background |
| `--color-bg-secondary` | `#EBEBE6` | Slightly darker surface, alternating rows / panels |
| `--color-bg-elevated` | `#FFFFFF` | Cards, modals, elevated surfaces |
| `--color-bg-dark` | `#0A0A0A` | Dark fills, navbar, inverted blocks |

## Text

| Token | Old value | Corrected value | Usage |
|---|---|---|---|
| `--color-text-primary` | `#0A0A0A` (Ink) | — (unchanged) | Headings, body text, borders |
| `--color-text-secondary` | `#555555` | — (unchanged) | Secondary text; passes WCAG AA at 6.76:1 |
| `--color-text-muted` | `#8A8A8A` | **`#6B6B6B`** — *correction from the UX review (M4)* | Small mono labels. Old value fails WCAG 2.1 AA at 3.13:1 on `#F4F4F0`; corrected value reaches 4.5:1+. Use the old `#8A8A8A` only for large display text, never for 9–10px labels. |
| `--color-text-inverse` | `#FFFFFF` | — (unchanged) | Text on dark surfaces |

## Accents

| Token | Value | Usage |
|---|---|---|
| `--color-accent-danger` | `#800020` (Deep Burgundy) | Overdue, destructive actions; passes WCAG AA at 9.88:1 |
| `--color-accent-danger-bg` | `#FDF2F2` | Danger background tint |
| `--color-accent-success` | `#014421` (Forest Green) | Completed / success states |
| `--color-accent-success-bg` | `#F0FAF4` | Success background tint |
| `--color-accent-warning` | `#B8860B` (Dark Goldenrod) | Due-soon / warning; 3.15:1 on `#FFFBF0` — **fails AA for small text** |
| `--color-accent-warning-bg` | `#FFFBF0` | Warning background tint |

**Correction from the review (M4):** warning text on light backgrounds must be darkened to a
darker bronze for small sizes so it reaches 4.5:1. Use `#7A5C00` for warning text at 9–12px;
keep `#B8860B` only for large display elements, borders and fills.

## Borders

| Token | Value | Usage |
|---|---|---|
| `--color-border-heavy` | `#0A0A0A` | 2px solid borders on cards, buttons, inputs, modals |
| `--color-border-light` | `#CCCCCC` | Subtle hairlines / dividers |

## Typography

| Token | Family | Usage |
|---|---|---|
| `--font-serif` | Cormorant Garamond (600) | Headlines, big numerals, masthead |
| `--font-sans` | DM Sans | Body text, buttons, card content |
| `--font-mono` | Space Mono | Micro-labels, eyebrow labels, dates, codes, badges |

Type scale (as used in the product):

| Role | Font | Size | Usage |
|---|---|---|---|
| Masthead / page headline | Cormorant Garamond 600 | 48–56px | "Buenos días, María." |
| Section headline | Cormorant Garamond 600 | 28–32px | Section titles, card titles |
| Card title | Cormorant Garamond 600 | 20–24px | Client / regulation names |
| Body | DM Sans 400 | 16px / 1.6 | Body copy, action text |
| Small body | DM Sans 400/500 | 14px | Meta text, footer strips |
| Micro-label | Space Mono 400/700 | 9–11px, uppercase, letter-spaced | Eyebrow labels, badges, dates, counts |

## Shape, shadow, spacing

- **Border radius: 0 everywhere.** Hard edges, no rounding — including buttons, inputs, badges, modals.
- **Offset block shadow:** `6px 6px 0 #0A0A0A` on cards, modals and primary buttons; smaller
  `3px 3px 0 #0A0A0A` on compact elements. Danger/overdue cards use a burgundy shadow
  (`6px 6px 0 #800020`).
- **Borders:** 2px solid `#0A0A0A` for containers and primary controls; 1px `#CCCCCC` for
  internal dividers.
- **Focus:** 2px solid `#0A0A0A` outline, 2px offset, square corners (`:focus-visible`).
- **Spacing rhythm:** 8px base grid; section padding 24–32px; card padding 16–24px; gaps 12–16px.

## Status & priority (corrected glossary, M3)

| Status | Colour | Old label (do not use) |
|---|---|---|
| Pendiente | warning gold `#B8860B` (text darkened to `#7A5C00` at small sizes) | `Pdte.` / `PDTE` |
| En curso | ink `#0A0A0A` | `Curso` |
| Completada | forest green `#014421` | `Acl.` / `Hecho` |
| Descartada | muted grey `#6B6B6B` (corrected) | `X` / `Desc` |

| Priority | Colour |
|---|---|
| Alta | solid black badge, white text (`#0A0A0A` bg, `#FFFFFF` text) |
| Media | outlined badge, ink text |
| Baja | dashed outline badge, muted text |

Section badges (Regulatory): **Section I, II, III — white text on black background**
(`bg-text-primary` + `text-bg-elevated` only). The old code also applied `text-text-primary`,
which made Section I badges black-on-black (bug M1). One text-colour class only.

## Nouns (corrected glossary, M3)

- Matches page count: **acciones** (not "Docs")
- Regulatory page count: **disposiciones** (not "Docs")
- Clients page count: **clientes** (not "Docs")
- "Todos" for "all" filters on every page (not "ALL" / "TOD")

## Paste-ready CSS variables

```css
:root {
  --color-bg-primary: #F4F4F0;
  --color-bg-secondary: #EBEBE6;
  --color-bg-elevated: #FFFFFF;
  --color-bg-dark: #0A0A0A;
  --color-text-primary: #0A0A0A;
  --color-text-secondary: #555555;
  --color-text-muted: #6B6B6B;        /* corrected from #8A8A8A (M4) */
  --color-text-inverse: #FFFFFF;
  --color-accent-danger: #800020;
  --color-accent-danger-bg: #FDF2F2;
  --color-accent-success: #014421;
  --color-accent-success-bg: #F0FAF4;
  --color-accent-warning: #B8860B;
  --color-accent-warning-text: #7A5C00; /* corrected darker bronze for small text (M4) */
  --color-accent-warning-bg: #FFFBF0;
  --color-border-heavy: #0A0A0A;
  --color-border-light: #CCCCCC;
  --font-sans: 'DM Sans', sans-serif;
  --font-serif: 'Cormorant Garamond', serif;
  --font-mono: 'Space Mono', monospace;
  --shadow-block: 6px 6px 0 #0A0A0A;
  --shadow-block-sm: 3px 3px 0 #0A0A0A;
  --radius: 0;
}
```
