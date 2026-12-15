import type { ClientMatch, Priority } from './mock-data'

// Shared helpers for the client-first portal (Version C): per-client workload,
// short Spanish dates, the drafted client email and the morning digest.
// Everything here is derived from real match data — nothing is estimated.

export type MatchStatus = ClientMatch['status']

export const STATUS_LABELS: Record<MatchStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

export const STATUS_STYLES: Record<MatchStatus, string> = {
  pendiente: 'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso: 'bg-text-primary text-bg-elevated border-text-primary',
  completada: 'bg-bg-elevated text-accent-success border-accent-success',
  descartada: 'bg-transparent text-text-muted border-border-light border-dashed',
}

export const ALL_STATUSES: MatchStatus[] = ['pendiente', 'en_curso', 'completada', 'descartada']

export function isOpen(m: Pick<ClientMatch, 'status'>): boolean {
  return m.status === 'pendiente' || m.status === 'en_curso'
}

// ---------------------------------------------------------------------------
// Dates (date-only ISO strings are formatted in UTC so they never shift a day)
// ---------------------------------------------------------------------------

function parseDay(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`)
}

export function todayISO(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' })
}

/** "18 dic" */
export function shortDate(iso: string): string {
  return parseDay(iso)
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace('.', '')
}

/** "18 dic 2026" */
export function longDate(iso: string | null): string {
  if (!iso) return 'Sin plazo'
  return parseDay(iso)
    .toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .replace('.', '')
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((parseDay(toISO).getTime() - parseDay(fromISO).getTime()) / 86_400_000)
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

// ---------------------------------------------------------------------------
// Per-client workload
// ---------------------------------------------------------------------------

export interface ClientWorkload {
  cif: string
  name: string
  open: ClientMatch[]
  closed: ClientMatch[]
  overdue: number
  /** Earliest deadline among open actions (may be in the past). */
  nextDeadline: string | null
  hasHighPriority: boolean
}

const PRIORITY_RANK: Record<Priority, number> = { alta: 0, media: 1, baja: 2, informativa: 3 }

export function sortByUrgency(a: ClientMatch, b: ClientMatch): number {
  if (a.deadline && b.deadline && a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1
  if (a.deadline && !b.deadline) return -1
  if (!a.deadline && b.deadline) return 1
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
}

export function workloadFor(cif: string, name: string, matches: ClientMatch[], today = todayISO()): ClientWorkload {
  const mine = matches.filter((m) => m.clientCIF.toUpperCase() === cif.toUpperCase())
  const open = mine.filter(isOpen).sort(sortByUrgency)
  const closed = mine.filter((m) => !isOpen(m))
  const deadlines = open.map((m) => m.deadline).filter((d): d is string => !!d).sort()
  return {
    cif,
    name,
    open,
    closed,
    overdue: deadlines.filter((d) => d < today).length,
    nextDeadline: deadlines[0] ?? null,
    hasHighPriority: open.some((m) => m.priority === 'alta'),
  }
}

/** Groups every match by client (keyed by CIF) and returns workloads, most urgent first. */
export function workloadsByClient(matches: ClientMatch[], today = todayISO()): ClientWorkload[] {
  const names = new Map<string, string>()
  for (const m of matches) if (!names.has(m.clientCIF)) names.set(m.clientCIF, m.clientName)
  return [...names.entries()].map(([cif, name]) => workloadFor(cif, name, matches, today)).sort(compareWorkloads)
}

export function compareWorkloads(a: ClientWorkload, b: ClientWorkload): number {
  if ((a.open.length > 0) !== (b.open.length > 0)) return a.open.length > 0 ? -1 : 1
  if (a.overdue !== b.overdue) return b.overdue - a.overdue
  if (a.nextDeadline && b.nextDeadline && a.nextDeadline !== b.nextDeadline) return a.nextDeadline < b.nextDeadline ? -1 : 1
  if (a.nextDeadline && !b.nextDeadline) return -1
  if (!a.nextDeadline && b.nextDeadline) return 1
  return a.name.localeCompare(b.name, 'es')
}

/** "2 acciones · vence 18 dic" — the headline on every client card. */
export function workloadLabel(w: ClientWorkload, today = todayISO()): string {
  if (w.open.length === 0) return 'Sin acciones abiertas'
  const count = plural(w.open.length, 'acción', 'acciones')
  if (!w.nextDeadline) return `${count} · sin plazo`
  if (w.nextDeadline < today) return `${count} · venció ${shortDate(w.nextDeadline)}`
  if (w.nextDeadline === today) return `${count} · vence hoy`
  return `${count} · vence ${shortDate(w.nextDeadline)}`
}

export type Urgency = 'vencida' | 'esta-semana' | 'normal' | 'ninguna'

export function urgencyOf(w: ClientWorkload, today = todayISO()): Urgency {
  if (w.open.length === 0) return 'ninguna'
  if (w.overdue > 0) return 'vencida'
  if (w.nextDeadline && daysBetween(today, w.nextDeadline) <= 7) return 'esta-semana'
  return 'normal'
}

// ---------------------------------------------------------------------------
// Drafted, forwardable email per match
// ---------------------------------------------------------------------------

export interface EmailDraft {
  subject: string
  body: string
}

export function buildClientEmail(match: ClientMatch): EmailDraft {
  const lines: string[] = ['Estimado cliente:', '']
  lines.push(
    `Le escribimos porque una novedad normativa publicada en el BOE puede afectar a ${match.clientName}: ${match.regulatoryTitle}.`,
  )
  if (match.impactSummary) lines.push('', `Por qué le afecta: ${match.impactSummary}`)
  if (match.specificObligation) lines.push('', `Qué obligación nueva hay: ${match.specificObligation}`)
  if (match.requiredAction) lines.push('', `Qué vamos a hacer / qué necesitamos de usted: ${match.requiredAction}`)
  if (match.deadline) lines.push('', `Plazo: ${longDate(match.deadline)}.`)
  if (match.nonComplianceRisk) lines.push('', `Si no se cumple: ${match.nonComplianceRisk}`)
  if (match.sourceUrl) lines.push('', `Fuente oficial: ${match.sourceUrl}`)
  lines.push('', 'Quedamos a su disposición para cualquier duda.', '', 'Un saludo.')
  return {
    subject: `${match.regulatoryTitle}${match.deadline ? ` — plazo ${shortDate(match.deadline)}` : ''}`,
    body: lines.join('\n'),
  }
}

export function draftAsText(d: EmailDraft): string {
  return `Asunto: ${d.subject}\n\n${d.body}`
}

export function mailtoHref(d: EmailDraft): string {
  return `mailto:?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`
}

// ---------------------------------------------------------------------------
// Morning digest (same structure the email will have: grouped by client)
// ---------------------------------------------------------------------------

export interface DigestSection {
  workload: ClientWorkload
  lines: string[]
}

export interface Digest {
  subject: string
  intro: string
  sections: DigestSection[]
}

/**
 * `reviewed` is the real number of disposiciones ingested today (null when
 * unknown — then the sentence is simply omitted rather than estimated).
 */
export function buildDigest(matches: ClientMatch[], reviewed: number | null, today = todayISO()): Digest {
  const workloads = workloadsByClient(matches, today).filter((w) => w.open.length > 0)
  const n = workloads.length
  const subject = n === 0 ? 'Resumen de hoy: sin acciones abiertas' : `Resumen de hoy: ${plural(n, 'cliente', 'clientes')} con acciones abiertas`
  const intro =
    `${n === 0 ? 'No hay acciones abiertas en su cartera.' : `Tiene acciones abiertas en ${plural(n, 'cliente', 'clientes')}.`}` +
    (reviewed !== null ? ` Disposiciones revisadas hoy: ${reviewed}.` : '')
  const sections = workloads.map((w) => ({
    workload: w,
    lines: w.open.map(
      (m) => `${m.regulatoryTitle} — ${m.requiredAction}${m.deadline ? ` (plazo ${shortDate(m.deadline)})` : ''}`,
    ),
  }))
  return { subject, intro, sections }
}

export function digestAsText(d: Digest, today = todayISO()): string {
  const out = [`Asunto: ${d.subject}`, '', d.intro]
  for (const s of d.sections) {
    out.push('', `${s.workload.name} — ${workloadLabel(s.workload, today)}`)
    for (const l of s.lines) out.push(`  • ${l}`)
  }
  return out.join('\n')
}
