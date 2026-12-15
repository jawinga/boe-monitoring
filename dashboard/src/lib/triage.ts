import type { ClientMatch, Priority } from './mock-data'

export type MatchStatus = ClientMatch['status']

export const STATUS_LABELS: Record<MatchStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

export const ALL_STATUSES: MatchStatus[] = ['pendiente', 'en_curso', 'completada', 'descartada']

/** Single-key shortcuts (keyboard is an accelerant — every action also has a button). */
export const STATUS_KEYS: Record<string, MatchStatus> = {
  p: 'pendiente',
  e: 'en_curso',
  c: 'completada',
  d: 'descartada',
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export const PRIORITY_RANK: Record<Priority, number> = { alta: 0, media: 1, baja: 2, informativa: 3 }

export function todayStart(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export function isOpen(m: Pick<ClientMatch, 'status'>): boolean {
  return m.status === 'pendiente' || m.status === 'en_curso'
}

export function isOverdue(m: Pick<ClientMatch, 'status' | 'deadline'>): boolean {
  return isOpen(m) && !!m.deadline && new Date(m.deadline + 'T00:00:00') < todayStart()
}

export function daysUntil(iso: string): number {
  const ms = new Date(iso + 'T00:00:00').getTime() - todayStart().getTime()
  return Math.round(ms / 86_400_000)
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/** "vencida hace 2 días", "hoy", "mañana", "en 5 días". Null when there is no deadline. */
export function deadlineLabel(iso: string | null): string | null {
  if (!iso) return null
  const d = daysUntil(iso)
  if (d < -1) return `vencida hace ${-d} días`
  if (d === -1) return 'vencida ayer'
  if (d === 0) return 'vence hoy'
  if (d === 1) return 'vence mañana'
  return `en ${d} días`
}

export function pluralActions(n: number): string {
  return `${n} ${n === 1 ? 'acción' : 'acciones'}`
}

/** Case/accent-insensitive normalisation for search and "Mis acciones" matching. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** True when the match's responsable corresponds to the signed-in user. */
export function isMine(m: Pick<ClientMatch, 'assignedTo'>, me: { fullName: string | null; email: string }): boolean {
  const assigned = fold(m.assignedTo)
  if (!assigned) return false
  const candidates = [me.fullName, me.email].filter((x): x is string => !!x).map(fold)
  return candidates.some((c) => c === assigned || (c.length > 0 && assigned.includes(c)) || (assigned.length > 2 && c.includes(assigned)))
}

// ── Snooze (stored in this browser only) ──────────────────────────────────────

export const SNOOZE_STORAGE_KEY = 'opeflux.triage.snooze.v1'
export type SnoozeMap = Record<string, string> // matchId -> ISO date (yyyy-mm-dd) until which hidden

export function readSnooze(): SnoozeMap {
  try {
    const raw = window.localStorage.getItem(SNOOZE_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as SnoozeMap
    const today = new Date().toISOString().slice(0, 10)
    return Object.fromEntries(Object.entries(parsed).filter(([, until]) => until > today))
  } catch {
    return {}
  }
}

export function writeSnooze(map: SnoozeMap): boolean {
  try {
    window.localStorage.setItem(SNOOZE_STORAGE_KEY, JSON.stringify(map))
    return true
  } catch {
    return false
  }
}

export function snoozeUntil(daysFromNow: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  return d.toISOString().slice(0, 10)
}

// ── Saved views ───────────────────────────────────────────────────────────────

export interface ViewFilters {
  status: 'all' | MatchStatus
  priority: 'all' | Priority
  mine: boolean
  overdueOnly: boolean
  snoozedOnly: boolean
  search: string
}

export const DEFAULT_FILTERS: ViewFilters = {
  status: 'all',
  priority: 'all',
  mine: false,
  overdueOnly: false,
  snoozedOnly: false,
  search: '',
}

export interface SavedView {
  id: string
  name: string
  filters: ViewFilters
  builtIn?: boolean
}

export const BUILT_IN_VIEWS: SavedView[] = [
  { id: 'todas', name: 'Todas', builtIn: true, filters: DEFAULT_FILTERS },
  { id: 'mis-acciones', name: 'Mis acciones', builtIn: true, filters: { ...DEFAULT_FILTERS, mine: true } },
  { id: 'pendientes', name: 'Pendientes', builtIn: true, filters: { ...DEFAULT_FILTERS, status: 'pendiente' } },
  { id: 'vencidas', name: 'Vencidas', builtIn: true, filters: { ...DEFAULT_FILTERS, overdueOnly: true } },
  { id: 'alta', name: 'Prioridad alta', builtIn: true, filters: { ...DEFAULT_FILTERS, priority: 'alta' } },
  { id: 'aplazadas', name: 'Aplazadas', builtIn: true, filters: { ...DEFAULT_FILTERS, snoozedOnly: true } },
]

export const VIEWS_STORAGE_KEY = 'opeflux.triage.views.v1'

export function readViews(): SavedView[] {
  try {
    const raw = window.localStorage.getItem(VIEWS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedView[]
    return Array.isArray(parsed)
      ? parsed.filter((v) => v && typeof v.id === 'string' && typeof v.name === 'string' && v.filters).map((v) => ({ ...v, filters: { ...DEFAULT_FILTERS, ...v.filters }, builtIn: false }))
      : []
  } catch {
    return []
  }
}

export function writeViews(views: SavedView[]): boolean {
  try {
    window.localStorage.setItem(VIEWS_STORAGE_KEY, JSON.stringify(views))
    return true
  } catch {
    return false
  }
}

export function filtersEqual(a: ViewFilters, b: ViewFilters): boolean {
  return (
    a.status === b.status && a.priority === b.priority && a.mine === b.mine &&
    a.overdueOnly === b.overdueOnly && a.snoozedOnly === b.snoozedOnly && a.search === b.search
  )
}

export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  const tag = t.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable
}
