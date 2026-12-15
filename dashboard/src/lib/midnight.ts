import type { ClientMatch, Priority } from './mock-data'

export type MatchStatus = ClientMatch['status']

export const STATUS_LABELS: Record<MatchStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}
export const ALL_STATUSES: MatchStatus[] = ['pendiente', 'en_curso', 'completada', 'descartada']
export const STATUS_BY_KEY: Record<string, MatchStatus> = {
  '1': 'pendiente',
  '2': 'en_curso',
  '3': 'completada',
  '4': 'descartada',
}
export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export function todayISO(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export function isOpen(status: MatchStatus): boolean {
  return status === 'pendiente' || status === 'en_curso'
}

export function isOverdue(deadline: string | null, status: MatchStatus): boolean {
  return !!deadline && deadline < todayISO() && isOpen(status)
}

/** 15 dic — compact, monospace friendly */
export function shortDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).replace('.', '')
}

export function longDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '')
}

/** "en 3 d", "hoy", "hace 2 d" */
export function relativeDays(iso: string | null): string {
  if (!iso) return ''
  const diff = Math.round(
    (new Date(`${iso}T00:00:00`).getTime() - new Date(`${todayISO()}T00:00:00`).getTime()) / 86_400_000,
  )
  if (diff === 0) return 'hoy'
  if (diff === 1) return 'mañana'
  if (diff === -1) return 'ayer'
  return diff > 0 ? `en ${diff} d` : `hace ${-diff} d`
}

export function pluralActions(n: number): string {
  return `${n} ${n === 1 ? 'acción' : 'acciones'}`
}

export function nextFriday(from = new Date()): string {
  const d = new Date(from)
  const add = ((5 - d.getDay() + 7) % 7) || 7
  d.setDate(d.getDate() + add)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export function boeSourceUrl(boeRef: string): string | null {
  const id = boeRef.trim()
  return id ? `https://www.boe.es/diario_boe/txt.php?id=${encodeURIComponent(id)}` : null
}

export function buildClientEmail(match: ClientMatch): string {
  const parts = [
    `Asunto: ${match.regulatoryTitle}`,
    '',
    'Estimado cliente:',
    '',
    `Le informamos de una novedad normativa que puede afectar a ${match.clientName}: ${match.regulatoryTitle}.`,
  ]
  if (match.impactSummary) parts.push('', match.impactSummary)
  if (match.specificObligation) parts.push('', `Obligación: ${match.specificObligation}`)
  if (match.requiredAction) parts.push('', `Qué haremos / qué necesitamos: ${match.requiredAction}`)
  if (match.deadline) parts.push('', `Plazo: ${longDate(match.deadline)}`)
  if (match.nonComplianceRisk) parts.push('', `Riesgo de incumplimiento: ${match.nonComplianceRisk}`)
  if (match.sourceUrl) parts.push('', `Más información: ${match.sourceUrl}`)
  parts.push('', 'Quedamos a su disposición para cualquier consulta.', '', 'Un saludo.')
  return parts.join('\n')
}

export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}
