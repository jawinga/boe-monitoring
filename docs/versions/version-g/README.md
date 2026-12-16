# Version G — La Mesa ("outbox, not inbox")

Route: `/g`. Code: `dashboard/src/app/g/`, `dashboard/src/components/mesa/Mesa.tsx`, `dashboard/src/lib/outbox.ts`.
Theme is scoped to `.mesa`, so Versions A–F are untouched.

## The idea

Versions A–F are dashboards *about* the BOE: you read them, then go and do the work. G starts from the
other end. The gestor does not want to read the BOE; they want the work already done. So every open match
arrives as a **finished deliverable to approve**: the email for the client, drafted; the internal task with
its owner; the deadline as a stamp; and why this client was matched. You approve, edit, mark "no aplica" or
leave it for later. When the stack is empty the page says so and tells you when the next BOE arrives.
Success is measured by how fast you can close the app.

## What is on the page

- **One sentence as the home**: "5 correos listos para tus 5 clientes. Ningún plazo vence esta semana. Unos
  12 minutos para dejarlo hecho." It updates as you work, ends in "Has terminado", and on a day with nothing
  relevant says "Hoy no hay nada que te afecte. Puedes cerrar esto."
- **The stack**: one letter at a time with the next ones peeking behind it. Approve stamps it "Aprobado" in sello red.
  - *Por qué este cliente*: only overlaps the data really shows (CNAE ↔ sector afectado, convenio, territorio,
    plantilla ↔ obligaciones laborales). When none can be shown it says so instead of inventing one.
  - Drafted email in a letter serif, editable in place, "Abrir en el correo" (mailto) as well.
  - Internal task with the person it is assigned to, plus the boe.es source link.
- **Horizonte**: open deadlines by vencido / esta semana / este mes / 3 meses / más adelante / sin plazo.
  Clicking a row brings that letter to the top of the stack.
- **Pregunta a tu cartera**: "¿A quién afecta… facturación electrónica?" Keyword search over client profiles and
  the norms matched to them. It is labelled as not using AI.
- Keyboard as an accelerant, never a gate: ↵ aprobar · E editar · N no aplica · L después · Z deshacer · / preguntar.
  Every action also has a visible button. Mobile puts a full-width "Aprobar" under the thumb.

## Honest limits

- "Aprobar" copies the email and marks the match `completada` (PATCH `/api/matches`). There is no direct
  sending yet (the email module is still open in Phase 1); the page says so under the buttons.
- If saving fails, the letter comes back to the top of the stack with an error; nothing is silently lost.
- Without a database it runs on the mock data and shows "Modo demostración: … no se guarda".
- Email drafts are built from match fields with a fixed template, not by Claude. A Claude-written draft per
  client is the obvious next step.

## What it sacrifices

Browsing. There is no table, no filters and no regulation archive on this page; the top bar links to the
existing Acciones, Clientes and BOE pages for that. It is built for clearing today, not for exploring.

## Screenshots

| Desk | Approving | Finished | Mobile |
|---|---|---|---|
| ![](01-desk.png) | ![](02-approve-stamp.png) | ![](03-finished.png) | ![](04-mobile.png) |
