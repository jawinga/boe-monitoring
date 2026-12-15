import type { ClientMatch, Priority } from './mock-data'

export type MatchStatus = ClientMatch['status']

/** One glossary used identically on every page. */
export const STATUS_LABELS: Record<MatchStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export const SECTION_LABELS: Record<string, string> = {
  I: 'Disposiciones generales',
  II: 'Autoridades y personal',
  III: 'Otras disposiciones',
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export const countActions = (n: number) => plural(n, 'acción', 'acciones')
export const countRegulations = (n: number) => plural(n, 'disposición', 'disposiciones')
export const countClients = (n: number) => plural(n, 'cliente', 'clientes')

export function startOfToday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export function isOpen(status: MatchStatus): boolean {
  return status === 'pendiente' || status === 'en_curso'
}

export function isOverdue(iso: string | null, status: MatchStatus): boolean {
  return !!iso && isOpen(status) && new Date(iso) < startOfToday()
}

export function formatDate(iso: string | null, withYear = true): string {
  if (!iso) return 'Sin plazo'
  return new Date(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

/** Official BOE page for a disposición (BOE-A-YYYY-NNNN). */
export function boeUrl(boeRef: string | undefined | null): string | null {
  if (!boeRef || !/^BOE-[A-Z]-\d{4}-\d+$/.test(boeRef)) return null
  return `https://www.boe.es/buscar/doc.php?id=${boeRef}`
}
