// Version G — "La Mesa" (outbox, not inbox).
//
// Turns open matches into ready-to-approve deliverables: a drafted email for
// the client, an internal task, the deadline and the reasons the client was
// matched. Pure functions only (no database access), so they run on the server
// for the first render and in the browser for "Pregunta a tu cartera".

import type { ClientMatch, Priority, RegulatoryItem } from './mock-data'
import type { ClientProfile } from './queries'
import { boeUrl } from './boe'

export interface Reason {
  /** The client's own data point, e.g. "CNAE 5610" */
  client: string
  /** What it overlaps with in the disposición, e.g. "sector afectado" */
  norma: string
}

export interface Deliverable {
  matchId: string
  clientName: string
  clientCIF: string
  clientProvince: string | null
  priority: Priority
  status: ClientMatch['status']
  deadline: string | null
  /** Whole days from today to the deadline (negative when overdue) */
  daysLeft: number | null
  regulationId: string
  regulationTitle: string
  regulationShort: string
  boeRef: string | null
  boeLink: string | null
  publicationDate: string | null
  summary: string | null
  obligation: string | null
  risk: string | null
  action: string
  assignee: string
  reasons: Reason[]
  emailSubject: string
  emailBody: string
  /** Rough minutes to review and approve */
  minutes: number
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export function todayISO(now: Date = new Date()): string {
  const d = new Date(now)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.UTC(+fromISO.slice(0, 4), +fromISO.slice(5, 7) - 1, +fromISO.slice(8, 10))
  const b = Date.UTC(+toISO.slice(0, 4), +toISO.slice(5, 7) - 1, +toISO.slice(8, 10))
  return Math.round((b - a) / 86_400_000)
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export function shortDate(iso: string): string {
  return `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`
}

export function longDate(iso: string): string {
  return `${+iso.slice(8, 10)} de ${MONTHS_LONG[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`
}

/** "vence hoy", "vence mañana", "vence en 12 días", "venció hace 3 días" */
export function deadlinePhrase(daysLeft: number | null): string {
  if (daysLeft === null) return 'sin plazo'
  if (daysLeft === 0) return 'vence hoy'
  if (daysLeft === 1) return 'vence mañana'
  if (daysLeft > 1) return `vence en ${daysLeft} días`
  if (daysLeft === -1) return 'venció ayer'
  return `venció hace ${-daysLeft} días`
}

/** Next BOE edition: tomorrow, skipping Sunday (holidays are not known here). */
export function nextBoeLabel(now: Date = new Date()): string {
  const d = new Date(now)
  d.setDate(d.getDate() + 1)
  if (d.getDay() === 0) return 'el lunes a las 7:45'
  return 'mañana a las 7:45'
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

function endSentence(s: string): string {
  const t = s.trim()
  return /[.!?]$/.test(t) ? t : `${t}.`
}

const MINUTES: Record<Priority, number> = { alta: 3, media: 2, baja: 1, informativa: 1 }

// ---------------------------------------------------------------------------
// Why this client? Only overlaps we can show from the data; never invented.
// ---------------------------------------------------------------------------

function deriveReasons(client: ClientProfile | undefined, reg: RegulatoryItem | undefined): Reason[] {
  if (!client || !reg) return []
  const reasons: Reason[] = []
  const regText = fold(`${reg.title} ${reg.aiSummary}`)

  for (const code of client.cnaeCodes) {
    if (reg.affectedSectors.some((s) => code.startsWith(s) || s.startsWith(code))) {
      reasons.push({ client: `CNAE ${code}`, norma: 'sector afectado' })
    }
  }
  if (client.convenioColectivo && regText.includes(fold(client.convenioColectivo))) {
    reasons.push({ client: `Convenio ${client.convenioColectivo}`, norma: 'convenio citado en la norma' })
  }
  for (const place of [client.comunidad, client.provincia]) {
    if (place && regText.includes(fold(place))) {
      reasons.push({ client: place, norma: 'ámbito territorial' })
      break
    }
  }
  if (client.entityType && /autonom/.test(regText) && fold(client.entityType) === 'autonomo') {
    reasons.push({ client: 'Autónomo', norma: 'tipo de contribuyente' })
  }
  if (client.numEmployees > 0 && /(nomina|cotizacion|convenio|salari|contrat|retencion)/.test(regText)) {
    reasons.push({ client: `${client.numEmployees} empleados`, norma: 'obligaciones laborales' })
  }
  return reasons
}

// ---------------------------------------------------------------------------
// The email draft (Spanish, usted). Plain text so it can be copied anywhere.
// ---------------------------------------------------------------------------

function draftEmail(d: Omit<Deliverable, 'emailSubject' | 'emailBody' | 'minutes'>, signer: string): {
  subject: string
  body: string
} {
  const subject = `${d.regulationShort}: qué cambia para ${d.clientName}`
  const source = d.boeRef ? ` (${d.boeRef})` : ''
  const published = d.publicationDate ? `El BOE del ${longDate(d.publicationDate)} publica` : 'El BOE publica'
  const lines = [
    'Buenos días:',
    '',
    `${published} «${d.regulationTitle}»${source}, que afecta a ${d.clientName.replace(/\.$/, '')}.`,
  ]
  const what = d.obligation ?? d.summary
  if (what) lines.push('', `Qué cambia: ${endSentence(what)}`)
  lines.push('', `Qué haremos desde la gestoría: ${endSentence(lowerFirst(d.action))}`)
  if (d.deadline) lines.push(`El plazo es el ${longDate(d.deadline)}.`)
  if (d.risk) lines.push('', `Si no se hiciera a tiempo: ${endSentence(lowerFirst(d.risk))}`)
  lines.push('', 'Si necesitamos algún documento, se lo pediremos. Cualquier duda, estamos a su disposición.', '', 'Un saludo,', signer)
  return { subject, body: lines.join('\n') }
}

// ---------------------------------------------------------------------------
// Build the outbox
// ---------------------------------------------------------------------------

const PRIORITY_RANK: Record<Priority, number> = { alta: 0, media: 1, baja: 2, informativa: 3 }

export function isOpen(status: ClientMatch['status']): boolean {
  return status === 'pendiente' || status === 'en_curso'
}

export function buildDeliverables(
  matches: ClientMatch[],
  clients: ClientProfile[],
  regulations: RegulatoryItem[],
  signer: string,
  today: string = todayISO(),
): Deliverable[] {
  const clientByCif = new Map(clients.map((c) => [c.cif.toUpperCase(), c]))
  const regById = new Map(regulations.map((r) => [r.id, r]))

  const out = matches.filter((m) => isOpen(m.status)).map((m): Deliverable => {
    const client = clientByCif.get(m.clientCIF.toUpperCase())
    const reg = regById.get(m.regulatoryItemId)
    const boeRef = reg?.boeRef || null
    const base = {
      matchId: m.id,
      clientName: m.clientName,
      clientCIF: m.clientCIF,
      clientProvince: client?.provincia ?? null,
      priority: m.priority,
      status: m.status,
      deadline: m.deadline,
      daysLeft: m.deadline ? daysBetween(today, m.deadline) : null,
      regulationId: m.regulatoryItemId,
      regulationTitle: reg?.title ?? m.regulatoryTitle,
      regulationShort: m.regulatoryTitle,
      boeRef,
      boeLink: m.sourceUrl ?? (boeRef ? boeUrl(boeRef) : null),
      publicationDate: reg?.publicationDate ?? null,
      summary: m.impactSummary ?? reg?.aiSummary ?? null,
      obligation: m.specificObligation ?? null,
      risk: m.nonComplianceRisk ?? null,
      action: m.requiredAction,
      assignee: m.assignedTo,
      reasons: deriveReasons(client, reg),
    }
    const { subject, body } = draftEmail(base, signer)
    return { ...base, emailSubject: subject, emailBody: body, minutes: MINUTES[m.priority] ?? 1 }
  })

  // Overdue first, then priority, then nearest deadline.
  return out.sort((a, b) => {
    const ao = a.daysLeft !== null && a.daysLeft < 0 ? 0 : 1
    const bo = b.daysLeft !== null && b.daysLeft < 0 ? 0 : 1
    if (ao !== bo) return ao - bo
    const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    if (p !== 0) return p
    return (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999)
  })
}

// ---------------------------------------------------------------------------
// Horizon buckets
// ---------------------------------------------------------------------------

export type HorizonBucket = 'vencido' | 'semana' | 'mes' | 'trimestre' | 'despues' | 'sin_plazo'

export const BUCKET_LABEL: Record<HorizonBucket, string> = {
  vencido: 'Vencido',
  semana: 'Esta semana',
  mes: 'Este mes',
  trimestre: 'Próximos 3 meses',
  despues: 'Más adelante',
  sin_plazo: 'Sin plazo',
}

/** Calendar-month distance between two ISO dates (YYYY-MM-DD). */
function monthsApart(fromISO: string, toISO: string): number {
  const [fy, fm] = fromISO.split('-').map(Number)
  const [ty, tm] = toISO.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm)
}

/** ISO date (YYYY-MM-DD) that is `n` months after `fromISO`, clamped to the month's last day. */
function addMonthsISO(fromISO: string, n: number): string {
  const [y, m, d] = fromISO.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const ty = Math.floor(total / 12)
  const tm = (total % 12) + 1
  const last = new Date(Date.UTC(ty, tm, 0)).getUTCDate()
  return `${ty}-${String(tm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

/**
 * "Este mes" is only deadlines inside the current calendar month (after the
 * next 7 days). "Próximos 3 meses" is what follows, up to the same day three
 * months from today (rolling, so on 16 Dec it ends on 16 Mar, not 31 Mar).
 */
export function bucketOf(
  daysLeft: number | null,
  deadline: string | null = null,
  today: string = todayISO(),
): HorizonBucket {
  if (daysLeft === null) return 'sin_plazo'
  if (daysLeft < 0) return 'vencido'
  if (daysLeft <= 7) return 'semana'
  if (!deadline) return daysLeft <= 31 ? 'mes' : daysLeft <= 92 ? 'trimestre' : 'despues'
  if (monthsApart(today, deadline) <= 0) return 'mes'
  return deadline <= addMonthsISO(today, 3) ? 'trimestre' : 'despues'
}

// ---------------------------------------------------------------------------
// "Pregunta a tu cartera" — keyword search over the portfolio and the
// regulations it is matched to. Deterministic, no AI: the UI says so.
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  'a al algo con cual cuales de del el en es esta este esto la las le les lo los mi mis nueva nuevas nuevo nuevos o para por que quien quienes se su sus un una y afecta afectan afectado afectados afectara cliente clientes tengo hay real decreto ley norma'.split(' '),
)

export interface PortfolioHit {
  clientName: string
  clientCIF: string
  why: string[]
  open: number
}

export interface PortfolioAnswer {
  terms: string[]
  hits: PortfolioHit[]
  regulations: { id: string; title: string }[]
}

export function queryTerms(q: string): string[] {
  return fold(q)
    .split(/[^a-z0-9ñ]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
}

export function askPortfolio(
  q: string,
  clients: ClientProfile[],
  regulations: RegulatoryItem[],
  deliverables: Deliverable[],
  openIds: Set<string> = new Set(deliverables.map((d) => d.matchId)),
): PortfolioAnswer {
  const terms = queryTerms(q)
  if (terms.length === 0) return { terms, hits: [], regulations: [] }
  const has = (text: string | null | undefined) => !!text && terms.some((t) => fold(text).includes(t))

  const hits = new Map<string, PortfolioHit>()
  const add = (name: string, cif: string, why: string) => {
    const key = cif.toUpperCase()
    const hit = hits.get(key) ?? {
      clientName: name,
      clientCIF: cif,
      why: [],
      open: deliverables.filter((d) => d.clientCIF.toUpperCase() === key && openIds.has(d.matchId)).length,
    }
    if (!hit.why.includes(why)) hit.why.push(why)
    hits.set(key, hit)
  }

  for (const c of clients) {
    if (has(c.name) || has(c.cif)) add(c.name, c.cif, 'Nombre o CIF')
    if (has(c.convenioColectivo)) add(c.name, c.cif, `Convenio ${c.convenioColectivo}`)
    if (has(c.provincia) || has(c.comunidad)) add(c.name, c.cif, `${c.provincia ?? c.comunidad}`)
    if (has(c.entityType)) add(c.name, c.cif, `Forma jurídica ${c.entityType}`)
    for (const code of c.cnaeCodes) if (terms.some((t) => code.startsWith(t))) add(c.name, c.cif, `CNAE ${code}`)
  }

  const regs = regulations.filter((r) => has(r.title) || has(r.aiSummary))
  for (const r of regs) {
    for (const d of deliverables) {
      if (d.regulationId === r.id) add(d.clientName, d.clientCIF, `Afectado por: ${d.regulationShort}`)
    }
  }
  for (const d of deliverables) {
    if (has(d.regulationShort) || has(d.action)) add(d.clientName, d.clientCIF, `Afectado por: ${d.regulationShort}`)
  }

  return {
    terms,
    hits: [...hits.values()].sort((a, b) => b.open - a.open || a.clientName.localeCompare(b.clientName)),
    regulations: regs.map((r) => ({ id: r.id, title: r.title })),
  }
}
