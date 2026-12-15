'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { CommandPalette, ShortcutOverlay, type PaletteAction } from '@/components/MatchesCommandPalette'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-butter text-accent-warning',
  en_curso:   'bg-peach text-accent-danger',
  completada: 'bg-sage text-accent-success',
  descartada: 'bg-sand text-text-muted',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

const ALL_STATUSES: ClientMatch['status'][] = ['pendiente', 'en_curso', 'completada', 'descartada']

type StatusFilter = 'all' | ClientMatch['status']
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'
type Scope = 'team' | 'mine'

interface Filters {
  scope: Scope
  status: StatusFilter
  priority: PriorityFilter
  overdueOnly: boolean
  search: string
}

interface SavedView {
  id: string
  name: string
  filters: Filters
}

interface CurrentUser {
  email: string
  fullName: string | null
  role: 'admin' | 'member'
}

const DEFAULT_FILTERS: Filters = {
  scope: 'team',
  status: 'all',
  priority: 'all',
  overdueOnly: false,
  search: '',
}

const FILTERS_KEY = 'boe-monitor:matches:filters'
const VIEWS_KEY = 'boe-monitor:matches:views'

function readStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage unavailable — filters simply won't persist
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso) < TODAY
}

// Keyboard shortcuts 1-4 set the status
const STATUS_BY_KEY: Record<string, ClientMatch['status']> = {
  '1': 'pendiente',
  '2': 'en_curso',
  '3': 'completada',
  '4': 'descartada',
}

function nextFriday(from = new Date()): Date {
  const d = new Date(from)
  d.setHours(8, 0, 0, 0)
  const add = ((5 - d.getDay() + 7) % 7) || 7
  d.setDate(d.getDate() + add)
  return d
}

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ─── Status dropdown ──────────────────────────────────────────────────────────

function StatusSelect({
  matchId,
  currentStatus,
  onStatusChange,
}: {
  matchId: string
  currentStatus: ClientMatch['status']
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
}) {
  const [open, setOpen] = useState(false)
  const dropdownStyle = STATUS_STYLES[currentStatus]

  return (
    <div className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className={`font-sans text-xs font-bold px-3 py-1 flex items-center gap-1 cursor-pointer transition-colors hover:brightness-95 ${dropdownStyle}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {STATUS_LABELS[currentStatus]}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setOpen(false) }} />
          <div
            className="absolute right-0 top-full z-50 mt-1 w-32 rounded-[2rem] bg-bg-elevated shadow-warm shadow-warm divide-y divide-border-light"
            role="listbox"
          >
            {ALL_STATUSES.map((status) => {
              const sStyle = STATUS_STYLES[status]
              const isActive = status === currentStatus
              return (
                <button
                  key={status}
                  role="option"
                  aria-selected={isActive}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!isActive) onStatusChange(matchId, status)
                    setOpen(false)
                  }}
                  className={`flex w-full rounded-xl px-3 py-2 text-sm font-sans font-bold cursor-pointer hover:bg-sand ${isActive ? 'bg-butter text-text-primary' : 'text-text-secondary'}`}
                >
                  {STATUS_LABELS[status]}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Match card ───────────────────────────────────────────────────────────────

function MatchCard({
  match,
  onStatusChange,
  onClick,
  onSnooze,
  focused,
}: {
  match: ClientMatch
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onClick: () => void
  onSnooze: () => void
  focused: boolean
}) {
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <div
      onClick={onClick}
      data-match-id={match.id}
      aria-current={focused ? 'true' : undefined}
      className={`${focused ? 'outline outline-4 outline-offset-4 outline-terracotta ' : ''}cursor-pointer rounded-[2rem] flex h-full flex-col justify-between overflow-hidden shadow-warm transition-all hover:-translate-y-1 hover:shadow-lift ${overdue ? 'bg-peach' : 'bg-bg-elevated'}`}
    >
      <div className="p-6 pl-12">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-extrabold leading-tight line-clamp-2" title={match.clientName}>
              {match.clientName}
            </h3>
            <p className="mt-1 text-sm text-text-secondary">{match.clientCIF}</p>
          </div>
          <PriorityBadge priority={match.priority} />
        </div>

        <p className="mb-3 rounded-2xl bg-bg-primary px-4 py-2 text-sm font-bold text-text-primary">
          {match.regulatoryTitle}
        </p>

        <p className="text-base leading-relaxed text-text-secondary line-clamp-3">{match.requiredAction}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-line/60 p-3 text-xs font-bold">
        <div className="flex flex-col items-center justify-center rounded-2xl bg-bg-primary p-2 text-center">
          <span className="mb-0.5 text-text-muted">Responsable</span>
          <span className="max-w-full truncate text-text-primary" title={match.assignedTo}>{match.assignedTo.split(' ')[0]}</span>
        </div>
        <div className={`flex flex-col items-center justify-center rounded-2xl p-2 text-center ${overdue ? 'bg-terracotta text-white' : 'bg-bg-primary'}`}>
          <span className={overdue ? 'mb-0.5 text-white/85' : 'mb-0.5 text-text-muted'}>{overdue ? 'Vencida' : 'Plazo'}</span>
          <span className={overdue ? '' : 'text-text-primary'}>{formatDate(match.deadline)}</span>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={onSnooze}
            className="rounded-full bg-sand px-3 py-0.5 text-xs font-bold text-text-secondary hover:bg-ochre hover:text-text-primary cursor-pointer"
            title="Recordar el viernes (H)"
          >
            Posponer
          </button>
          <StatusSelect matchId={match.id} currentStatus={match.status} onStatusChange={onStatusChange} />
        </div>
      </div>
    </div>
  )
}

// ─── Match Modal ──────────────────────────────────────────────────────────────

function buildClientEmail(match: ClientMatch): string {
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
  if (match.deadline) parts.push('', `Plazo: ${formatDate(match.deadline)}`)
  if (match.nonComplianceRisk) parts.push('', `Riesgo de incumplimiento: ${match.nonComplianceRisk}`)
  if (match.sourceUrl) parts.push('', `Más información: ${match.sourceUrl}`)
  parts.push('', 'Quedamos a su disposición para cualquier consulta.', '', 'Un saludo.')
  return parts.join('\n')
}

function Section({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-3xl p-6 ${tone}`}>
      <h3 className="mb-2 font-display text-xl font-extrabold">{title}</h3>
      {children}
    </section>
  )
}

function MatchModal({
  match,
  onClose,
  onStatusChange,
  onSnooze,
}: {
  match: ClientMatch
  onClose: () => void
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onSnooze: () => void
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = 'auto'
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const [copied, setCopied] = useState(false)

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildClientEmail(match))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard unavailable
    }
  }

  if (!match) return null

  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Acción de ${match.clientName}`}>
      <div className="absolute inset-0 bg-bg-dark/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[2.5rem] bg-bg-primary shadow-lift">
        {/* Header colour block */}
        <div className="relative overflow-hidden bg-terracotta px-8 py-7 text-white">
          <div aria-hidden className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-ochre" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="mb-1 text-sm font-bold text-peach">{match.clientCIF}</p>
              <h2 className="font-display text-4xl font-extrabold leading-none" style={{ color: 'inherit' }}>{match.clientName}</h2>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-bg-elevated p-0.5"><PriorityBadge priority={match.priority} /></span>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">Responsable: {match.assignedTo || 'Sin asignar'}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${overdue ? 'bg-bg-dark text-white' : 'bg-white/20'}`}>
                  {overdue ? 'Vencida el' : 'Plazo:'} {formatDate(match.deadline)}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/90 text-text-primary transition-colors hover:bg-ochre cursor-pointer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6 sm:p-8">
          {match.impactSummary && (
            <Section title="Por qué le afecta" tone="bg-butter">
              <p className="whitespace-pre-wrap text-base leading-relaxed">{match.impactSummary}</p>
            </Section>
          )}

          {match.specificObligation && (
            <Section title="Qué tiene que hacer el cliente" tone="bg-bg-elevated">
              <p className="whitespace-pre-wrap text-base leading-relaxed">{match.specificObligation}</p>
            </Section>
          )}

          <Section title="Qué hacemos nosotros" tone="bg-sage">
            <p className="whitespace-pre-wrap text-base leading-relaxed">{match.requiredAction}</p>
          </Section>

          {match.nonComplianceRisk && (
            <Section title="Qué pasa si no se cumple" tone="bg-peach">
              <p className="whitespace-pre-wrap text-base leading-relaxed">{match.nonComplianceRisk}</p>
            </Section>
          )}

          <Section title="La norma" tone="bg-bg-elevated">
            <p className="mb-3 text-base font-bold">{match.regulatoryTitle}</p>
            {match.sourceUrl && (
              <a
                href={match.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-sand px-4 py-1.5 text-sm font-bold hover:bg-ochre transition-colors"
              >
                Ver en boe.es ↗
              </a>
            )}
          </Section>
        </div>

        {/* Footer: every action is a button; keyboard shortcuts only accelerate */}
        <div className="flex flex-col items-stretch justify-between gap-3 bg-bg-elevated p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-text-secondary">Estado:</span>
            <StatusSelect matchId={match.id} currentStatus={match.status} onStatusChange={onStatusChange} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onSnooze}
              className="rounded-full bg-sand px-5 py-2.5 text-sm font-bold text-text-primary hover:bg-ochre cursor-pointer transition-colors"
              title="Recordar el viernes (H)"
            >
              Posponer hasta el viernes
            </button>
            <button
              onClick={copyEmail}
              className="rounded-full bg-terracotta px-6 py-2.5 text-sm font-extrabold text-white hover:bg-terracotta-deep cursor-pointer transition-colors"
            >
              {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 50
type ViewMode = 'cards' | 'table'
type SortKey = 'priority' | 'client' | 'deadline' | 'assigned' | 'status'
type Counts = { pendiente: number; en_curso: number; completada: number; descartada: number; overdue: number }
const EMPTY_COUNTS: Counts = { pendiente: 0, en_curso: 0, completada: 0, descartada: 0, overdue: 0 }

function toISO(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export default function MatchesPage() {
  const router = useRouter()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [savedViews, setSavedViews] = useState<SavedView[]>([])
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [savingView, setSavingView] = useState(false)
  const [viewName, setViewName] = useState('')
  const statusFilter = filters.status
  const priorityFilter = filters.priority
  const search = filters.search

  function patchFilters(patch: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...patch }))
  }
  const setStatusFilter = (status: StatusFilter) => patchFilters({ status })
  const setPriorityFilter = (priority: PriorityFilter) => patchFilters({ priority })
  const setSearch = (value: string) => patchFilters({ search: value })

  function showMine() {
    setFilters({ ...DEFAULT_FILTERS, scope: 'mine' })
  }

  function saveCurrentView() {
    const name = viewName.trim()
    if (!name) return
    setSavedViews((prev) => [...prev, { id: `${Date.now()}`, name, filters }])
    setViewName('')
    setSavingView(false)
  }

  function deleteView(id: string) {
    setSavedViews((prev) => prev.filter((v) => v.id !== id))
  }

  // Restore persisted filters + saved views, and resolve the current user
  useEffect(() => {
    const stored = readStorage<Partial<Filters>>(FILTERS_KEY)
    // ?search=<client> comes from the client cards on the home page and wins over stored filters
    const searchParam = new URLSearchParams(window.location.search).get('search')
    if (searchParam) setFilters({ ...DEFAULT_FILTERS, search: searchParam })
    else if (stored) setFilters({ ...DEFAULT_FILTERS, ...stored })
    setSavedViews(readStorage<SavedView[]>(VIEWS_KEY) ?? [])
    setHydrated(true)

    // If the user can't be resolved, "my actions" shows an empty queue instead of hanging
    const unknownUser: CurrentUser = { email: '', fullName: null, role: 'member' }
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCurrentUser((data as CurrentUser | null) ?? unknownUser))
      .catch(() => setCurrentUser(unknownUser))
  }, [])

  // Persist filters across navigation
  useEffect(() => {
    if (hydrated) writeStorage(FILTERS_KEY, filters)
  }, [filters, hydrated])

  useEffect(() => {
    if (hydrated) writeStorage(VIEWS_KEY, savedViews)
  }, [savedViews, hydrated])
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedMatch, setSelectedMatch] = useState<ClientMatch | null>(null)
  const [regulationFilter, setRegulationFilter] = useState<string | null>(null)

  // Optional ?regulation=<id> deep link from the archive
  useEffect(() => {
    setRegulationFilter(new URLSearchParams(window.location.search).get('regulation'))
  }, [])
  const [view, setView] = useState<ViewMode>('cards')
  const [sort, setSort] = useState<SortKey>('priority')
  const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [assignee, setAssignee] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  // Names the current user may appear under in the "assigned to" column
  const myIdentifiers = useMemo(
    () => [currentUser?.fullName, currentUser?.email].filter((v): v is string => !!v && !!v.trim()),
    [currentUser],
  )
  // "My actions" needs to know who the user is before it can ask the server
  const waitingForUser = filters.scope === 'mine' && !currentUser

  const buildUrl = useCallback(
    (page: number) => {
      // "My actions" are sorted by deadline unless the user picked another column
      const effectiveSort = filters.scope === 'mine' && sort === 'priority' ? 'deadline' : sort
      const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort: effectiveSort, dir })
      if (statusFilter !== 'all') qs.set('status', statusFilter)
      if (priorityFilter !== 'all') qs.set('priority', priorityFilter)
      if (debouncedSearch) qs.set('q', debouncedSearch)
      if (regulationFilter) qs.set('regulation', regulationFilter)
      if (filters.overdueOnly) qs.set('overdue', '1')
      if (filters.scope === 'mine') {
        qs.set('open', '1')
        for (const a of myIdentifiers) qs.append('assignee', a)
      }
      return `/api/matches?${qs}`
    },
    [statusFilter, priorityFilter, debouncedSearch, regulationFilter, filters.scope, filters.overdueOnly, myIdentifiers, sort, dir],
  )

  // Loads page 1 (replace) or the next page (append).
  const loadMatches = useCallback(
    async (append = false, fromCount = 0) => {
      if (waitingForUser) return
      if (filters.scope === 'mine' && myIdentifiers.length === 0) {
        // Nothing to match the user against: show an empty queue rather than the whole team's
        setMatches([])
        setTotal(0)
        setCounts(EMPTY_COUNTS)
        setLoading(false)
        return
      }
      if (append) setLoadingMore(true)
      else setError(false)
      try {
        const res = await fetch(buildUrl(append ? Math.floor(fromCount / PAGE_SIZE) + 1 : 1))
        if (res.status === 401) {
          router.push('/login')
          return
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        {
          const data = await res.json()
          const items: ClientMatch[] = data.items ?? []
          setMatches((prev) => (append ? [...prev, ...items.filter((i) => !prev.some((p) => p.id === i.id))] : items))
          setTotal(data.total ?? items.length)
          setCounts(data.counts ?? EMPTY_COUNTS)
          if (!append) setSelected(new Set())
        }
      } catch {
        if (!append) setError(true)
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [buildUrl, router, waitingForUser, filters.scope, myIdentifiers],
  )

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  // Deep links from the home page: ?status=pendiente and ?match=<id>
  const deepLinkApplied = useRef(false)
  useEffect(() => {
    if (deepLinkApplied.current || loading) return
    deepLinkApplied.current = true
    const params = new URLSearchParams(window.location.search)
    const status = params.get('status')
    if (status && (ALL_STATUSES as string[]).includes(status)) {
      setStatusFilter(status as ClientMatch['status'])
    }
    const matchId = params.get('match')
    const target = matchId ? matches.find((m) => m.id === matchId) : null
    if (target) {
      // Make sure the selected match is visible under the active filter
      if (status !== target.status) setStatusFilter('all')
      setSelectedMatch(target)
    }
  }, [loading, matches])

  // Status update handler
  async function handleStatusChange(matchId: string, newStatus: ClientMatch['status']) {
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, status: newStatus } : m))
    )
    setSelectedMatch((m) => (m && m.id === matchId ? { ...m, status: newStatus } : m))

    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: matchId, status: newStatus }),
      })

      if (!res.ok) {
        loadMatches()
      }
    } catch {
      loadMatches()
    }
  }

  async function bulk(payload: Record<string, unknown>) {
    if (selected.size === 0) return
    setBulkBusy(true)
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...selected], ...payload }),
      })
      if (res.ok) {
        setAssignee('')
        await loadMatches()
      }
    } finally {
      setBulkBusy(false)
    }
  }

  function toggleSort(key: SortKey) {
    if (key === sort) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSort(key)
      setDir('asc')
    }
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allSelected = matches.length > 0 && matches.every((m) => selected.has(m.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(matches.map((m) => m.id)))
  const snoozeDays = (days: number) => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    return toISO(d)
  }

  // The server already hides snoozed matches, so the loaded page is what is visible
  const visible = matches
  const pendingCount    = counts.pendiente
  const inProgressCount = counts.en_curso
  const completedCount  = counts.completada
  const overdueCount    = counts.overdue

  // Snooze in the database until next Friday; the server then hides the match until that date
  async function snoozeOne(id: string) {
    const i = visible.findIndex((m) => m.id === id)
    if (focusedId === id) setFocusedId((visible[i + 1] ?? visible[i - 1])?.id ?? null)
    setMatches((prev) => prev.filter((m) => m.id !== id))
    setTotal((t) => Math.max(0, t - 1))
    if (selectedMatch?.id === id) setSelectedMatch(null)
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id], action: 'snooze', until: toISO(nextFriday()) }),
      })
      if (!res.ok) loadMatches()
    } catch {
      loadMatches()
    }
  }

  function moveFocus(delta: number) {
    if (visible.length === 0) return
    const i = visible.findIndex((m) => m.id === focusedId)
    const next = i === -1 ? (delta > 0 ? 0 : visible.length - 1) : Math.min(visible.length - 1, Math.max(0, i + delta))
    setFocusedId(visible[next].id)
    document.querySelector(`[data-match-id="${visible[next].id}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  // Only act on a focused card that is still on screen (filters or status changes can hide it)
  const focusedVisibleId = visible.some((m) => m.id === focusedId) ? focusedId : null
  const targetId = selectedMatch?.id ?? focusedVisibleId

  // Global keyboard shortcuts — accelerants only; every action also has a button
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setHelpOpen(false)
        setPaletteOpen((o) => !o)
        return
      }
      // The palette handles its own keys; don't let Escape also close the modal underneath
      if (paletteOpen) return
      if (e.key === 'Escape') {
        if (helpOpen) setHelpOpen(false)
        else if (selectedMatch) setSelectedMatch(null)
        return
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return

      const key = e.key.toLowerCase()
      if (e.key === '?') {
        setHelpOpen((o) => !o)
      } else if (helpOpen) {
        return
      } else if (key === 'j' && !selectedMatch) {
        moveFocus(1)
      } else if (key === 'k' && !selectedMatch) {
        moveFocus(-1)
      } else if (key === 'enter' && focusedVisibleId && !selectedMatch && !(e.target as HTMLElement).closest('button')) {
        const m = visible.find((x) => x.id === focusedVisibleId)
        if (m) setSelectedMatch(m)
      } else if (key === 'h' && targetId) {
        snoozeOne(targetId)
      } else if (STATUS_BY_KEY[e.key] && targetId) {
        handleStatusChange(targetId, STATUS_BY_KEY[e.key])
      } else {
        return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const paletteActions: PaletteAction[] = [
    ...(targetId
      ? [
          ...ALL_STATUSES.map((s, i) => ({
            id: `status-${s}`,
            label: `Marcar como ${s.replace('_', ' ')}`,
            hint: String(i + 1),
            onSelect: () => handleStatusChange(targetId, s),
          })),
          { id: 'snooze', label: 'Posponer · recordar el viernes', hint: 'H', onSelect: () => snoozeOne(targetId) },
        ]
      : []),
    { id: 'next', label: 'Siguiente expediente', hint: 'J', onSelect: () => moveFocus(1) },
    { id: 'prev', label: 'Anterior expediente', hint: 'K', onSelect: () => moveFocus(-1) },
    { id: 'help', label: 'Ver atajos de teclado', hint: '?', onSelect: () => setHelpOpen(true) },
    ...(['all', ...ALL_STATUSES] as StatusFilter[]).map((s) => ({
      id: `filter-${s}`,
      label: `Filtrar: ${s === 'all' ? 'todos' : s.replace('_', ' ')}`,
      onSelect: () => setStatusFilter(s),
    })),
  ]

  // In "my actions" the per-status counts are already limited to the user's matches
  const mineCount = counts.pendiente + counts.en_curso

  // Active filter chips (scope is shown by the tabs, not as a chip)
  const chips: { key: string; label: string; clear: () => void }[] = []
  if (filters.status !== 'all')
    chips.push({ key: 'status', label: `Estado: ${STATUS_LABELS[filters.status]}`, clear: () => patchFilters({ status: 'all' }) })
  if (filters.priority !== 'all')
    chips.push({ key: 'priority', label: `Prioridad: ${filters.priority.charAt(0).toUpperCase() + filters.priority.slice(1)}`, clear: () => patchFilters({ priority: 'all' }) })
  if (filters.overdueOnly)
    chips.push({ key: 'overdue', label: 'Vencidas', clear: () => patchFilters({ overdueOnly: false }) })
  if (filters.search)
    chips.push({ key: 'search', label: `Búsqueda: ${filters.search}`, clear: () => patchFilters({ search: '' }) })

  const navUser = currentUser ?? { email: '', fullName: null, role: 'member' as const }

  return (
    <main id="main-content" className="min-h-screen bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1240px] px-6 pb-4 pt-4">
        {/* Header */}
        <header className="mb-10 relative overflow-hidden rounded-[2.5rem] bg-ochre text-text-primary px-8 py-10 md:px-12 md:py-12">
          <div aria-hidden className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/25" />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-base font-bold opacity-90">Tu cola de trabajo</p>
              <h1 className="font-display text-6xl font-extrabold leading-[0.95] md:text-7xl" style={{ color: 'inherit' }}>Acciones</h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-white/80 px-5 py-2 text-base font-extrabold text-text-primary">{total} {total === 1 ? 'acción' : 'acciones'}</span>
              {overdueCount > 0 && (
                <span className="rounded-full bg-terracotta px-5 py-2 text-base font-extrabold text-white">
                  {overdueCount} {overdueCount === 1 ? 'vencida' : 'vencidas'}
                </span>
              )}
            </div>
          </div>
        </header>

        {regulationFilter && (
          <div className="mb-6 flex items-center gap-4 rounded-[2rem] bg-bg-elevated shadow-warm p-3 font-sans text-xs font-bold ">
            <span className="text-text-secondary">Filtrado por normativa:</span>
            <span className="text-text-primary truncate">
              {matches.find((m) => m.regulatoryItemId === regulationFilter)?.regulatoryTitle ?? regulationFilter}
            </span>
            <button
              onClick={() => {
                setRegulationFilter(null)
                window.history.replaceState(null, '', '/matches')
              }}
              className="ml-auto border border-border-light px-2 py-1 text-text-secondary hover:border-terracotta hover:text-text-primary transition-colors cursor-pointer"
            >
              Quitar ✕
            </button>
          </div>
        )}

        {/* Scope tabs + saved views */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex gap-1 self-start rounded-full bg-sand p-1.5" role="tablist" aria-label="Ámbito">
            {([
              { id: 'mine', label: `Mis acciones${filters.scope === 'mine' ? ` (${mineCount})` : ''}`, onClick: showMine },
              { id: 'team', label: 'Equipo', onClick: () => patchFilters({ scope: 'team' }) },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={filters.scope === tab.id}
                onClick={tab.onClick}
                className={`font-sans text-base font-extrabold px-6 py-2.5 cursor-pointer transition-colors ${filters.scope === tab.id ? 'bg-terracotta text-white shadow-warm' : 'text-text-secondary hover:bg-bg-elevated'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-sans text-xs text-text-secondary font-bold">Vistas guardadas</span>
            {savedViews.map((v) => (
              <span key={v.id} className="inline-flex items-stretch rounded-[2rem] bg-bg-elevated shadow-warm font-sans text-xs font-bold">
                <button
                  onClick={() => setFilters(v.filters)}
                  className="px-2 py-1 cursor-pointer hover:bg-bg-secondary"
                >
                  {v.name}
                </button>
                <button
                  onClick={() => deleteView(v.id)}
                  aria-label={`Eliminar vista ${v.name}`}
                  className="px-2 border-l border-border-light text-text-muted hover:text-accent-danger cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
            {savingView ? (
              <form
                onSubmit={(e) => { e.preventDefault(); saveCurrentView() }}
                className="inline-flex items-center gap-2"
              >
                <input
                  autoFocus
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder="Nombre de la vista"
                  maxLength={40}
                  className="border-b border-line bg-transparent py-1 font-sans text-xs placeholder-text-muted outline-none"
                />
                <button type="submit" className="font-sans text-xs font-bold px-3 py-1 border border-terracotta bg-terracotta text-white cursor-pointer">
                  Guardar
                </button>
                <button type="button" onClick={() => { setSavingView(false); setViewName('') }} className="font-sans text-xs font-bold text-text-secondary cursor-pointer">
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                onClick={() => setSavingView(true)}
                className="font-sans text-xs font-bold px-3 py-1 border border-dashed border-line rounded-[2rem] text-text-primary hover:bg-bg-secondary cursor-pointer"
              >
                + Guardar vista
              </button>
            )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mb-10 p-4 rounded-[2rem] bg-bg-elevated shadow-warm gap-6 flex flex-col xl:flex-row xl:items-center justify-between">
           {/* Search */}
           <div className="font-sans text-sm w-full xl:w-2/5">
              <input
                type="text"
                placeholder="Buscar cliente, CIF, norma o responsable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-line bg-bg-primary px-5 py-3 placeholder-text-muted text-text-primary outline-none focus:border-terracotta transition-colors "
              />
           </div>

           {/* Filter buttons */}
           <div className="flex flex-col md:flex-row gap-6 xl:w-3/5 xl:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-sans text-xs text-text-secondary font-bold">Estado</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'pendiente', 'en_curso', 'completada', 'descartada'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${statusFilter === s ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
                      >
                        {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
                      </button>
                    ))}
                 </div>
              </div>
              <div className="flex flex-col gap-2">
                 <span className="font-sans text-xs text-text-secondary font-bold">Prioridad</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPriorityFilter(p)}
                        className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${priorityFilter === p ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
                      >
                        {p === 'all' ? 'Todas' : p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    ))}
                    <button
                      onClick={() => patchFilters({ overdueOnly: !filters.overdueOnly })}
                      aria-pressed={filters.overdueOnly}
                      className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${filters.overdueOnly ? 'bg-accent-danger text-bg-elevated border-accent-danger' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
                    >
                      Vencidas
                    </button>
                 </div>
              </div>
           </div>
        </div>

        {/* Active filter chips */}
        {chips.length > 0 && (
          <div className="mb-8 -mt-6 flex flex-wrap items-center gap-2" aria-label="Filtros activos">
            {chips.map((c) => (
              <span key={c.key} className="inline-flex items-center gap-2 rounded-[2rem] bg-bg-elevated shadow-warm px-2 py-1 font-sans text-xs font-bold ">
                {c.label}
                <button onClick={c.clear} aria-label={`Quitar filtro ${c.label}`} className="text-text-muted hover:text-accent-danger cursor-pointer">×</button>
              </span>
            ))}
            <button
              onClick={() => setFilters((prev) => ({ ...DEFAULT_FILTERS, scope: prev.scope }))}
              className="font-sans text-xs font-bold text-text-secondary underline cursor-pointer hover:text-text-primary"
            >
              Limpiar todo
            </button>
          </div>
        )}

        {/* Status summary */}
        {!loading && (total > 0 || matches.length > 0) && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-sm font-bold">
            <span className="rounded-full bg-butter px-4 py-1.5 text-accent-warning">{pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}</span>
            <span className="rounded-full bg-peach px-4 py-1.5 text-accent-danger">{inProgressCount} en curso</span>
            <span className="rounded-full bg-sage px-4 py-1.5 text-accent-success">{completedCount} {completedCount === 1 ? 'completada' : 'completadas'}</span>
            <button
              onClick={() => setHelpOpen(true)}
              className="ml-auto rounded-full bg-sand px-4 py-1.5 text-text-secondary hover:bg-ochre hover:text-text-primary cursor-pointer"
            >
              ? Atajos de teclado
            </button>
          </div>
        )}

        {/* Content */}
        {loading ? (
           <div className="flex items-center justify-center py-32 font-display text-2xl font-extrabold text-text-secondary animate-pulse rounded-[2rem] bg-sand">
              Cargando tus acciones…
           </div>
        ) : error ? (
          <div role="alert" className="rounded-[2rem] bg-accent-danger-bg p-12 text-center">
            <p className="font-display text-2xl text-accent-danger font-extrabold mb-4">
              No se han podido cargar las acciones.
            </p>
            <button
              onClick={() => { setLoading(true); loadMatches() }}
              className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-[2rem] bg-bg-elevated shadow-warm p-14 text-center">
            <p className="font-display text-2xl text-text-primary font-extrabold mb-2">
              {matches.length === 0 ? 'Todavía no hay acciones' : 'Ninguna acción coincide con tu búsqueda'}
            </p>
            {matches.length > 0 && (
              <>
                <p className="font-sans text-sm text-text-secondary mb-4">
                  Pruebe con otro término de búsqueda o amplíe los filtros de estado y prioridad.
                </p>
                <button
                  onClick={() => { setSearch(''); setStatusFilter('all'); setPriorityFilter('all') }}
                  className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
                >
                  Limpiar filtros
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Bulk action bar */}
            {selected.size > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[2rem] bg-bg-elevated shadow-warm p-3 font-sans text-xs font-bold ">
                <span className="bg-terracotta text-white px-2 py-1">{selected.size} {selected.size === 1 ? 'seleccionada' : 'seleccionadas'}</span>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'status', status: 'completada' })} className="border border-line px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Marcar hecha
                </button>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(1) })} className="border border-line px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Posponer 1 día
                </button>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(7) })} className="border border-line px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Posponer 1 semana
                </button>
                <input
                  type="text"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="Responsable…"
                  maxLength={120}
                  className="border-b border-line bg-transparent py-1 placeholder-text-muted outline-none "
                />
                <button disabled={bulkBusy || !assignee.trim()} onClick={() => bulk({ action: 'reassign', assignedTo: assignee.trim() })} className="border border-line px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Reasignar
                </button>
                <button onClick={() => setSelected(new Set())} className="ml-auto text-text-secondary hover:text-text-primary cursor-pointer">
                  Limpiar
                </button>
              </div>
            )}

            {/* View toggle */}
            <div className="mb-4 flex items-center justify-between font-sans text-xs font-bold ">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                Seleccionar las visibles
              </label>
              <div className="flex gap-2" role="group" aria-label="Vista">
                {(['cards', 'table'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    className={`px-4 py-1.5 border transition-colors cursor-pointer ${view === v ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
                  >
                    {v === 'cards' ? 'Tarjetas' : 'Tabla'}
                  </button>
                ))}
              </div>
            </div>

            {view === 'cards' ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((match) => (
                  <div key={match.id} className="relative">
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar ${match.clientName}`}
                      checked={selected.has(match.id)}
                      onChange={() => toggleOne(match.id)}
                      className="absolute top-2 left-2 z-10"
                    />
                    <MatchCard
                      match={match}
                      onStatusChange={handleStatusChange}
                      onClick={() => { setFocusedId(match.id); setSelectedMatch(match) }}
                      onSnooze={() => snoozeOne(match.id)}
                      focused={match.id === focusedId}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-[2rem] bg-bg-elevated shadow-warm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-bg-primary">
                      <th scope="col" className="px-3 py-2 w-8" />
                      {([
                        ['client', 'Cliente'],
                        [null, 'Normativa'],
                        ['deadline', 'Plazo'],
                        ['priority', 'Prioridad'],
                        ['assigned', 'Responsable'],
                        ['status', 'Estado'],
                      ] as [SortKey | null, string][]).map(([key, label]) => (
                        <th
                          key={label}
                          scope="col"
                          aria-sort={key && key === sort ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                          className="whitespace-nowrap px-3 py-2 font-sans text-xs font-bold text-text-secondary"
                        >
                          {key ? (
                            <button onClick={() => toggleSort(key)} className="cursor-pointer hover:text-text-primary">
                              {label}{key === sort ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                            </button>
                          ) : label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light">
                    {visible.map((m) => {
                      const overdue = isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada'
                      return (
                        <tr key={m.id} onClick={() => setSelectedMatch(m)} className="cursor-pointer hover:bg-bg-secondary">
                          <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" aria-label={`Seleccionar ${m.clientName}`} checked={selected.has(m.id)} onChange={() => toggleOne(m.id)} />
                          </td>
                          <td className="px-3 py-2 font-sans text-sm font-bold whitespace-nowrap">
                            {m.clientName} <span className="font-sans text-xs text-text-secondary font-normal">{m.clientCIF}</span>
                          </td>
                          <td className="px-3 py-2 font-sans text-xs max-w-xs truncate" title={m.regulatoryTitle}>{m.regulatoryTitle}</td>
                          <td className={`px-3 py-2 font-sans text-xs whitespace-nowrap ${overdue ? 'text-accent-danger font-bold' : ''}`}>{formatDate(m.deadline)}</td>
                          <td className="px-3 py-2"><PriorityBadge priority={m.priority} /></td>
                          <td className="px-3 py-2 font-sans text-xs ">{m.assignedTo.split(' ')[0]}</td>
                          <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                            <StatusSelect matchId={m.id} currentStatus={m.status} onStatusChange={handleStatusChange} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="mt-8 flex flex-col items-center gap-3 font-sans text-xs font-bold ">
              <span className="text-text-secondary">Mostrando {matches.length} de {total}</span>
              {matches.length < total && (
                <button
                  onClick={() => loadMatches(true, matches.length)}
                  disabled={loadingMore}
                  className="rounded-full bg-terracotta px-8 py-3 text-sm font-bold text-white cursor-pointer hover:bg-terracotta-deep disabled:opacity-50"
                >
                  {loadingMore ? 'Cargando...' : 'Cargar más'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <Footer />

      {selectedMatch && (
        <MatchModal
          match={selectedMatch}
          onClose={() => setSelectedMatch(null)}
          onStatusChange={(id, st) => {
            handleStatusChange(id, st)
            setSelectedMatch((m) => (m && m.id === id ? { ...m, status: st } : m))
          }}
          onSnooze={() => snoozeOne(selectedMatch.id)}
        />
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
      <ShortcutOverlay open={helpOpen} onClose={() => setHelpOpen(false)} />
    </main>
  )
}
