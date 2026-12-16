# Opeflux design system: La Mesa

Source of truth: `dashboard/src/styles/tokens.css` (tokens), `dashboard/src/components/ui/` (components), live preview at `/design` (dev only, no auth). Reference migration: `dashboard/src/components/AyudasView.tsx`. Screenshots: `screenshots/`.

## 1. Principles

1. **Paper, not chrome.** Warm paper background, white-ish sheets (cards), thin warm rules. Soft radii (10-16px), soft shadows. No hard black borders, no offset block shadows.
2. **One red.** The sello (`--ds-accent`) means deadline, urgency, or the approval stamp. Nothing else is red. Errors in forms use it too because an error is urgent for the person filling the form.
3. **Green means done / cumple.** Amber means "por verificar". Blue is neutral information.
4. **Serif speaks, sans works, mono labels.** Fraunces for titles and big numbers; Inter for body and controls; JetBrains Mono for dates, CIF, codes, source tags, small uppercase labels.
5. **Never colour-only.** Every status carries an icon and a word (✔ Cumple, ✖ No cumple, ? Por verificar).
6. **Honest.** Copy never over-promises (section 7).

## 2. Colour tokens

Contrast is computed WCAG 2.x. "AA" = 4.5:1 for small text.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--ds-bg` | `#ece7dc` | page paper | |
| `--ds-bg-sunken` | `#e3dccd` | wells, skeletons, hover | do NOT put `--ds-muted` on it (4.35:1) |
| `--ds-surface` | `#fffdf8` | cards, inputs, dialogs | |
| `--ds-ink` | `#1b1915` | primary text, primary button | 15.6 on bg, 17.3 on surface |
| `--ds-ink-2` | `#4a453d` | secondary text | 7.0 on sunken |
| `--ds-muted` | `#6a6358` | labels, hints, mono meta | 4.81 on bg, 5.84 on surface (AA) |
| `--ds-on-solid` | `#fffdf8` | text on ink/accent/success fills | |
| `--ds-rule` | `#d6cebf` | decorative hairlines | not a control boundary |
| `--ds-rule-strong` | `#b9b0a0` | dashed frames, kbd, neutral badge border | decorative |
| `--ds-control-border` | `#8a8173` | input / checkbox / secondary-button border | 3.78 on surface (WCAG 1.4.11 needs 3) |
| `--ds-accent` | `#b3261e` | sello: deadlines, urgency, stamp, errors | 6.43 on surface, 5.33 on wash |
| `--ds-accent-wash` | `#f7e4df` | accent background | |
| `--ds-success` / `-wash` | `#1f5137` / `#e3efe6` | done, cumple, compatible | 9.02 / 7.75 |
| `--ds-warning` / `-wash` | `#7a4b00` / `#f6e8c8` | por verificar, uncertain data | 7.29 / 6.10 |
| `--ds-info` / `-wash` | `#1f4a6e` / `#e0eaf2` | neutral info, "en curso" | 9.13 / 7.61 |
| `--ds-focus` | `var(--ds-ink)` | focus ring colour | |
| `--ds-overlay` | ink at 45% | dialog backdrop | |

Tailwind utilities (via `@theme inline` in tokens.css): `bg-bg bg-bg-sunken bg-surface text-ink text-ink-2 text-muted border-rule border-rule-strong border-control text-accent bg-accent-wash text-success bg-success-wash text-warning bg-warning-wash text-info bg-info-wash rounded-sm/md/lg shadow-soft shadow-lift font-serif font-sans font-mono`.

### Status and priority usage

| Meaning | Colour | Words / icon |
|---|---|---|
| Deadline < 7 days, overdue, form error, approval stamp | accent | "Menos de 7 días", "Vence hoy", Stamp |
| Prioridad alta | accent badge | "Alta" |
| Prioridad media | warning badge | "Media" |
| Prioridad baja / informativa | neutral badge | "Baja", "Informativa" |
| Compatible / cumple / completada | success | ✔ |
| Por verificar / fecha calculada | warning | ? |
| No cumple / descartada | no cumple = accent (text ✖), descartada = neutral | ✖ |
| En curso | info | ◐ |
| Pendiente | neutral | ○ |

Workflow `StatusPill` never uses red: red stays reserved for time pressure.

## 3. Typography

Fonts load once in `app/layout.tsx` via `next/font` (`--nf-serif/sans/mono`); `tokens.css` exposes `--font-serif`, `--font-sans`, `--font-mono` (also Tailwind `font-serif` etc.) and `--ds-font-*`.

| Token | Size | Use |
|---|---|---|
| `--ds-text-xs` | 12px | mono labels, kbd, hints |
| `--ds-text-sm` | 13px | secondary copy, buttons |
| `--ds-text-base` | 15px | body, inputs (16px on mobile to stop iOS zoom) |
| `--ds-text-lg` | 18px | lead, aid titles |
| `--ds-text-xl` | 22px | card titles (serif) |
| `--ds-text-2xl` | 28px | section / dialog titles (serif) |
| `--ds-text-3xl` | 36px | page titles, big numbers (serif) |
| `--ds-text-display` | clamp 40-76px | hero only |

Line heights: `--ds-leading-tight` 1.15, `-snug` 1.35, `-body` 1.55.

Caveat: legacy `globals.css` has unlayered `h1..h6 { font-family: serif; font-weight: 600 }` which beats Tailwind utilities. Use the `ui/` components (CSS modules) for headings, or set the font inline, until the legacy rule is removed.

## 4. Spacing, radii, shadows, layout

- Spacing 4/8 scale: `--ds-space-1..8` = 4, 8, 12, 16, 24, 32, 48, 64 px.
- Radii: `--ds-radius-sm` 6 (kbd), `-md` 10 (buttons, inputs), `-lg` 14 (cards, dialogs), `-pill`.
- Shadows: `--ds-shadow-sm` (cards), `-md` (raised), `-lg` (dialogs), `-none`. Never offset block shadows.
- Layout: `--ds-touch` 44px minimum target on mobile/coarse pointers; `--ds-control-h` 40px; `--ds-page-max` 1180px.
- Z-index: `--ds-z-sticky` 20, `--ds-z-dialog` 60, `--ds-z-toast` 80.
- Motion: `--ds-ease`, `--ds-dur-fast` 120ms, `--ds-dur` 200ms, `--ds-dur-slow` 320ms. All durations collapse to ~0 under `prefers-reduced-motion`.

## 5. Components (`import { ... } from '@/components/ui'`)

| Component | Props (summary) | Notes |
|---|---|---|
| `Button` | `variant` primary/secondary/ghost/danger, `size` sm/md/lg, `block`, `loading`, `disabled` | loading sets `aria-busy`, ignores clicks, keeps focus |
| `LinkButton` | same + `href`, `external` | internal uses next/link; external adds "(se abre en una pestaña nueva)" for screen readers |
| `Card` / `Panel` | `title`, `kicker`, `headerAside`, `footer`, `tone` default/accent/muted, `raised`, `flush`, `headingLevel`, `as` | `accent` tone only for deadline urgency |
| `Badge` | `tone` neutral/accent/success/warning/info, `mono` | static label |
| `Chip` | `pressed`, `mono` | interactive, `aria-pressed` |
| `StatusPill` | `status` pendiente/en_curso/completada/descartada, `label?` | icon + text |
| `Field` | `label`, `hint`, `error`, `required`, `optional`, children `(control)=>node` | wires id, aria-describedby, aria-invalid |
| `Input` `Textarea` `Select` | Field props + native props, `small`, `wrapperClassName` | label always visible |
| `Checkbox` `Radio` | `label`, `hint` + native | custom box over a real input |
| `Dialog` | `open`, `onClose`, `title`, `description`, `footer`, `wide`, `initialFocusRef`, `returnFocusRef` | focus trap, Esc, backdrop click, scroll lock, focus return; `data-autofocus` marks initial focus |
| `Tabs` | `items`, `value`, `onChange`, `label` | roving tabindex, arrows/Home/End |
| `SegmentedControl` | `options`, `value`, `onChange`, `label` | aria-pressed group |
| `ToastProvider` / `useToast()` | `toast({title,text,tone,duration})` | `role=status` live region |
| `Kbd` | | keyboard hint |
| `EmptyState` | `title`, `icon`, `action`, children | say what will appear and when |
| `Skeleton` | `width`, `height` | decorative; pair with an sr-only status text |
| `PageHeader` | `kicker`, `title`, `description`, `actions`, `level` | serif h1 |
| `Stat` | `value`, `label`, `hint`, `tone` neutral/accent/success | big serif number |
| `ChecklistRow` / `ChecklistRows` | `state` cumple/no_cumple/desconocido, `label`, `source`, `clientValue`, `quote`, `action` | ✔/✖/? + text, expandable quote |
| `Stamp` | `tone` accent/success/neutral, `flat`, `pop` | the sello; short word ("Aprobado") |

Examples:

```tsx
<PageHeader kicker="Hoy" title="Cartas listas" actions={<Button variant="primary">Aprobar todas</Button>} />
<Card kicker="B87654321" title="Restaurante El Patio S.L." tone={urgent ? 'accent' : 'default'}>...</Card>
<Input label="CIF" error={err} hint="9 caracteres" />
<ChecklistRows><ChecklistRow state="desconocido" label="Antigüedad mínima de 2 años" source="Bases" /></ChecklistRows>
```

Do: one primary button per view; sentence-case labels; pair every colour with text; use `Card tone="accent"` only for deadlines.
Don't: hard-code hex; add box-shadows with offsets; use red for "error-ish but not time-related" decoration; build a new modal (use `Dialog`); use `Chip` where `Badge` (non-interactive) is meant.

## 6. Accessibility rules

- Visible focus ring on every interactive element (2px ink, 2px offset). Never `outline: none` without a replacement.
- Touch targets 44px under 640px or coarse pointers (buttons, inputs, chips, tabs).
- Status never by colour alone: icon + word.
- Text on washes: use the paired solid (warning on warning-wash etc.); muted only on bg or surface.
- Form controls have a visible label, hints/errors linked with `aria-describedby`; errors set `aria-invalid`.
- Dialogs: `role=dialog`, `aria-modal`, labelled by title, focus returns to the opener.
- External links announce "se abre en una pestaña nueva".
- Respect `prefers-reduced-motion` (tokens already do).

## 7. Copy and voice

Spanish, plain, short sentences, second person (tú) toward the gestoría. Say what happened and what to do next. Never over-promise (see `../ayudas-contract.md`): "posible ayuda", "encaja", "por verificar"; never "te corresponde", "seguro", "garantizado", no percentages of match, no promised amounts. Show budget (presupuesto total) and per-beneficiary maximum as separate lines; per-beneficiary only with a quote from the bases. Keep the disclaimer "Esta información es orientativa; la concesión depende de la resolución del órgano convocante" in client emails. Discarding always asks for a reason. Labels in sentence case; mono/uppercase only for small meta.

## 8. Migration checklist (old system to La Mesa)

| Old | New |
|---|---|
| `border-[2px] border-border-heavy`, `border-border-light` | `border border-rule` (decor) or `border-control` (controls); better, `<Card>` |
| `shadow-[6px_6px_0_0_...]` | `<Card raised>` / `shadow-soft` |
| `bg-bg-primary` / `bg-bg-secondary` / `bg-bg-elevated` | `bg-bg` / `bg-bg-sunken` / `bg-surface` |
| `text-text-primary/secondary/muted` | `text-ink` / `text-ink-2` / `text-muted` |
| `text-accent-danger` + `-bg` | `text-accent` + `bg-accent-wash` (deadline/urgency ONLY; else warning/neutral) |
| `text-accent-success` + `-bg`, `text-accent-warning` + `-bg` | `text-success` `bg-success-wash`, `text-warning` `bg-warning-wash` |
| `font-mono text-[10px] uppercase font-bold tracking-widest` | `font-mono text-xs tracking-wider text-muted` (or a component) |
| `font-serif uppercase` headings (Cormorant) | serif headings in sentence case via `PageHeader` / `Card title` |
| raw `<button class="border ...">` | `Button` / `Chip` |
| raw `<select>/<input>` with labels | `Select` / `Input` / `Field` |
| bespoke modals | `Dialog` |
| inline badge spans | `Badge` / `StatusPill` |
| hard-coded hex | token |

Steps: 1) swap classes per the table; 2) replace bespoke controls with `ui/` components; 3) check every status has text; 4) check red is only used for time pressure; 5) view at 1280 and 390 px; 6) delete the old classes you no longer use. Legacy `@theme` tokens in `globals.css` stay until the last page is migrated.

## 9. Adopting the system in a page (recipe)

1. Use Tailwind token utilities or `ui/` components; do not import `mesa.css`.
2. Wrap the page in `bg-bg text-ink` (or let a layout do it); body font is already Inter.
3. Use `PageHeader` for the title, `Card` for blocks, `Button`/`LinkButton` for actions.
4. Mount `ToastProvider` once if you need toasts.
5. Check `/design` for the right component before writing a new one.

Status: the migration is complete. The legacy `--color-bg-*`, `--color-text-*`, `--color-accent-*` and `--color-border-*` variables were removed from `globals.css`, and the `/d` (Midnight Ops) variant was deleted. New code must use only the `--ds-*` tokens and the utilities in section 2.
