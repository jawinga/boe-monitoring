'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { CommandPalette, ShortcutOverlay, type PaletteAction } from '@/components/MatchesCommandPalette'
import type { ClientMatch } from '@/lib/mock-data'
import AyudasView from '@/components/AyudasView'
import MatchesViewTabs, { type MatchesView } from '@/components/MatchesViewTabs'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso:   'bg-text-primary text-bg-elevated border-text-primary',
  completada: 'bg-bg-elevated text-text-primary border-border-heavy',
  descartada: 'bg-transparent text-text-muted border-border-light border-dashed',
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
        className={`font-mono text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 border flex items-center gap-1 cursor-pointer transition-colors ${dropdownStyle}`}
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
            className="absolute right-0 top-full z-50 mt-1 w-32 border-2 border-border-heavy bg-bg-elevated shadow-[4px_4px_0_0_rgba(10,10,10,1)] divide-y divide-border-light"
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
                  className={`flex w-full px-3 py-2 text-[10px] font-mono uppercase font-bold tracking-widest cursor-pointer hover:bg-bg-secondary ${isActive ? 'bg-bg-secondary text-text-primary' : 'text-text-secondary'}`}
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
      className={`${focused ? 'outline outline-4 outline-offset-4 outline-text-primary ' : ''}cursor-pointer border-[2px] bg-bg-elevated flex flex-col justify-between transition-transform hover:-translate-y-1 ${overdue ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]' : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'}`}
    >
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
             <h3 className="font-serif text-2xl font-bold leading-tight uppercase line-clamp-2" title={match.clientName}>
              {match.clientName}
            </h3>
            <p className="font-mono text-sm border-b border-border-light inline-block pb-px mt-1">{match.clientCIF}</p>
          </div>
          <PriorityBadge priority={match.priority} />
        </div>

        <p className="mb-4 text-xs font-bold font-sans text-text-primary uppercase tracking-wide border-l-2 border-text-primary pl-2 bg-bg-primary p-2">
          {match.regulatoryTitle}
        </p>

        <p className="mb-6 text-sm font-sans text-text-secondary line-clamp-3 leading-relaxed">
          {match.requiredAction}
        </p>
      </div>

      <div className="grid grid-cols-3 border-t-2 border-border-heavy bg-bg-primary divide-x divide-border-light text-[10px] uppercase font-mono font-bold tracking-widest">
         <div className="p-2 flex flex-col justify-center items-center text-center">
            <span className="text-text-muted mb-1">RSP</span>
            <span className="text-text-primary truncate max-w-full" title={match.assignedTo}>{match.assignedTo.split(' ')[0]}</span>
         </div>
         <div className={`p-2 flex flex-col justify-center items-center text-center ${overdue ? 'bg-accent-danger text-bg-elevated' : ''}`}>
            <span className={overdue ? 'text-bg-elevated opacity-80 mb-1' : 'text-text-muted mb-1'}>PLAZO</span>
            <span className={overdue ? '' : 'text-text-primary'}>{formatDate(match.deadline)}</span>
         </div>
         <div className="p-2 flex flex-col gap-1 justify-center items-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={onSnooze}
              className="font-mono text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 border border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
              title="Recordar el viernes (H)"
            >
              Posponer
            </button>
            <StatusSelect
              matchId={match.id}
              currentStatus={match.status}
              onStatusChange={onStatusChange}
            />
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
    return () => { document.body.style.overflow = 'auto' }
  }, [])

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-bg-primary/80 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-3xl border-[3px] border-border-heavy bg-bg-elevated shadow-[12px_12px_0_0_rgba(10,10,10,1)] flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-border-heavy p-6 bg-bg-primary">
          <div className="flex gap-4 items-center">
            <h2 className="font-serif text-3xl font-bold uppercase tracking-tight">{match.clientName}</h2>
            <PriorityBadge priority={match.priority} />
          </div>
          <button 
            onClick={onClose}
            className="p-2 border-2 border-transparent hover:border-text-primary transition-colors cursor-pointer"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div>
               <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-2 border-b border-border-light pb-2">Datos del Cliente</p>
               <p className="font-sans text-lg text-text-primary mb-1 font-bold">{match.clientName}</p>
               <p className="font-mono text-sm text-text-muted">CIF: {match.clientCIF}</p>
            </div>
            
            <div>
               <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-2 border-b border-border-light pb-2">Gestión</p>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                   <p className="font-mono text-xs text-text-muted mb-1">Responsable</p>
                   <p className="font-sans font-bold">{match.assignedTo}</p>
                 </div>
                 <div>
                   <p className="font-mono text-xs text-text-muted mb-1">Plazo Límite</p>
                   <p className="font-sans font-bold">{formatDate(match.deadline)}</p>
                 </div>
               </div>
            </div>
          </div>

          {match.impactSummary && (
            <div className="mb-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Por qué le afecta</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.impactSummary}</p>
            </div>
          )}

          {match.specificObligation && (
            <div className="mb-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Obligación Específica</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.specificObligation}</p>
            </div>
          )}

          <div className="mb-8">
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Normativa Aplicable</p>
             <div className="bg-bg-primary border-l-4 border-text-primary p-4">
                <p className="font-sans text-lg font-bold mb-2 uppercase">{match.regulatoryTitle}</p>
                {match.sourceUrl && (
                  <a
                    href={match.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] uppercase font-bold tracking-widest underline hover:text-text-secondary"
                  >
                    Ver en boe.es ↗
                  </a>
                )}
             </div>
          </div>

          <div>
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Acción Requerida</p>
             <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">
               {match.requiredAction}
             </p>
          </div>

          {match.nonComplianceRisk && (
            <div className="mt-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-accent-danger font-bold mb-4 border-b border-border-light pb-2">Riesgo de Incumplimiento</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.nonComplianceRisk}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t-[3px] border-border-heavy bg-bg-primary p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
           <div className="flex items-center gap-4 w-full sm:w-auto">
             <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">Estado Actual:</span>
             <StatusSelect matchId={match.id} currentStatus={match.status} onStatusChange={(id, st) => {
               onStatusChange(id, st);
               // Wait we could close if we want, but better keep it open maybe
             }} />
           </div>
           <button
             onClick={onSnooze}
             className="font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-1 border border-border-heavy text-text-primary hover:bg-bg-secondary cursor-pointer"
             title="Recordar el viernes (H)"
           >
             Posponer · viernes
           </button>
           <button
             onClick={copyEmail}
             className="font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-2 border-2 border-border-heavy bg-text-primary text-bg-elevated cursor-pointer hover:bg-bg-elevated hover:text-text-primary transition-colors"
           >
             {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
           </button>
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

function RegulatoryMatchesPage({
  section,
  onSectionChange,
}: {
  section: MatchesView
  onSectionChange: (view: MatchesView) => void
}) {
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
    if (stored) setFilters({ ...DEFAULT_FILTERS, ...stored })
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
    chips.push({ key: 'priority', label: `Prioridad: ${filters.priority}`, clear: () => patchFilters({ priority: 'all' }) })
  if (filters.overdueOnly)
    chips.push({ key: 'overdue', label: 'Vencidas', clear: () => patchFilters({ overdueOnly: false }) })
  if (filters.search)
    chips.push({ key: 'search', label: `Búsqueda: ${filters.search}`, clear: () => patchFilters({ search: '' }) })

  const navUser = currentUser ?? { email: '', fullName: null, role: 'member' as const }

  return (
    <main id="main-content" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              Expedientes · Estado
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Acciones y Tracking
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
             <div className="text-right">
                <p className="text-text-secondary mb-1">Volumen</p>
                <p className="font-bold text-text-primary">{total} Docs</p>
             </div>
             {overdueCount > 0 && (
                <div className="text-right border-l border-border-light pl-4">
                  <p className="text-accent-danger mb-1 font-bold">ALERTA</p>
                  <p className="bg-accent-danger text-bg-elevated px-2 py-0.5">{overdueCount} VENCIDAS</p>
                </div>
             )}
          </div>
        </header>

        <MatchesViewTabs view={section} onChange={onSectionChange} />

        {regulationFilter && (
          <div className="mb-6 flex items-center gap-4 border border-border-heavy bg-bg-elevated p-3 font-mono text-[10px] uppercase font-bold tracking-widest">
            <span className="text-text-secondary">Filtrado por normativa:</span>
            <span className="text-text-primary truncate">
              {matches.find((m) => m.regulatoryItemId === regulationFilter)?.regulatoryTitle ?? regulationFilter}
            </span>
            <button
              onClick={() => {
                setRegulationFilter(null)
                window.history.replaceState(null, '', '/matches')
              }}
              className="ml-auto border border-border-light px-2 py-1 text-text-secondary hover:border-text-primary hover:text-text-primary transition-colors cursor-pointer"
            >
              Quitar ✕
            </button>
          </div>
        )}

        {/* Scope tabs + saved views */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex" role="tablist" aria-label="Ámbito">
            {([
              { id: 'mine', label: `Mis acciones${filters.scope === 'mine' ? ` (${mineCount})` : ''}`, onClick: showMine },
              { id: 'team', label: 'Equipo', onClick: () => patchFilters({ scope: 'team' }) },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={filters.scope === tab.id}
                onClick={tab.onClick}
                className={`font-mono text-[10px] uppercase font-bold tracking-widest px-4 py-2 border-2 border-border-heavy cursor-pointer transition-colors ${filters.scope === tab.id ? 'bg-text-primary text-bg-elevated' : 'bg-bg-elevated text-text-primary hover:bg-bg-secondary'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">VISTAS</span>
            {savedViews.map((v) => (
              <span key={v.id} className="inline-flex items-stretch border border-border-heavy bg-bg-elevated font-mono text-[10px] uppercase font-bold">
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
                  placeholder="NOMBRE DE LA VISTA"
                  maxLength={40}
                  className="border-b-2 border-border-heavy bg-transparent py-1 font-mono text-[10px] uppercase placeholder-text-muted outline-none"
                />
                <button type="submit" className="font-mono text-[10px] uppercase font-bold px-2 py-1 border border-text-primary bg-text-primary text-bg-elevated cursor-pointer">
                  Guardar
                </button>
                <button type="button" onClick={() => { setSavingView(false); setViewName('') }} className="font-mono text-[10px] uppercase font-bold text-text-secondary cursor-pointer">
                  Cancelar
                </button>
              </form>
            ) : (
              <button
                onClick={() => setSavingView(true)}
                className="font-mono text-[10px] uppercase font-bold px-2 py-1 border border-dashed border-border-heavy text-text-primary hover:bg-bg-secondary cursor-pointer"
              >
                + Guardar vista
              </button>
            )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mb-10 p-4 border border-border-heavy bg-bg-elevated gap-6 flex flex-col xl:flex-row xl:items-center justify-between">
           {/* Search */}
           <div className="font-mono text-sm w-full xl:w-2/5">
              <input
                type="text"
                placeholder="Buscar por cliente, CIF, disposición, acción o responsable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors uppercase"
              />
           </div>

           {/* Filter buttons */}
           <div className="flex flex-col md:flex-row gap-6 xl:w-3/5 xl:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">ESTADO DE ACCIÓN</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'pendiente', 'en_curso', 'completada', 'descartada'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${statusFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
                      </button>
                    ))}
                 </div>
              </div>
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">NIVEL DE PRIORIDAD</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPriorityFilter(p)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === p ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      onClick={() => patchFilters({ overdueOnly: !filters.overdueOnly })}
                      aria-pressed={filters.overdueOnly}
                      className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${filters.overdueOnly ? 'bg-accent-danger text-bg-elevated border-accent-danger' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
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
              <span key={c.key} className="inline-flex items-center gap-2 border border-border-heavy bg-bg-elevated px-2 py-1 font-mono text-[10px] uppercase font-bold tracking-widest">
                {c.label}
                <button onClick={c.clear} aria-label={`Quitar filtro ${c.label}`} className="text-text-muted hover:text-accent-danger cursor-pointer">×</button>
              </span>
            ))}
            <button
              onClick={() => setFilters((prev) => ({ ...DEFAULT_FILTERS, scope: prev.scope }))}
              className="font-mono text-[10px] uppercase font-bold tracking-widest text-text-secondary underline cursor-pointer hover:text-text-primary"
            >
              Limpiar todo
            </button>
          </div>
        )}

        {/* Dynamic Headers based on logic state */}
        {!loading && (total > 0 || matches.length > 0) && (
           <div className="mb-8 p-4 border border-border-light bg-bg-primary flex flex-wrap gap-2 text-[10px] font-mono tracking-widest uppercase">
              <span className="font-bold border px-2 py-1 bg-accent-warning-bg border-accent-warning text-accent-warning">{pendingCount} Pendientes</span>
              <span className="font-bold border px-2 py-1 bg-text-primary text-bg-elevated border-text-primary">{inProgressCount} En Curso</span>
              <span className="font-bold border px-2 py-1 bg-bg-elevated text-text-primary border-border-heavy">{completedCount} Completadas</span>
              <button
                onClick={() => setHelpOpen(true)}
                className="ml-auto font-bold border px-2 py-1 border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
              >
                ? Atajos
              </button>
           </div>
        )}

        {/* Content */}
        {loading ? (
           <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
              Recuperando Acciones...
           </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-danger font-bold mb-4">
              No se han podido cargar las acciones.
            </p>
            <button
              onClick={() => { setLoading(true); loadMatches() }}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold mb-2">
              {matches.length === 0 ? 'NO HAY ACCIONES REGISTRADAS' : 'SIN RESULTADOS · EL REGISTRO NO ARROJA COINCIDENCIAS'}
            </p>
            {matches.length > 0 && (
              <>
                <p className="font-sans text-sm text-text-secondary mb-4">
                  Pruebe con otro término de búsqueda o amplíe los filtros de estado y prioridad.
                </p>
                <button
                  onClick={() => { setSearch(''); setStatusFilter('all'); setPriorityFilter('all') }}
                  className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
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
              <div className="mb-6 flex flex-wrap items-center gap-3 border-2 border-border-heavy bg-bg-elevated p-3 font-mono text-[10px] uppercase font-bold tracking-widest">
                <span className="bg-text-primary text-bg-elevated px-2 py-1">{selected.size} SELECCIONADAS</span>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'status', status: 'completada' })} className="border border-border-heavy px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Marcar hecha
                </button>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(1) })} className="border border-border-heavy px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Posponer 1 día
                </button>
                <button disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(7) })} className="border border-border-heavy px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Posponer 1 semana
                </button>
                <input
                  type="text"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="RESPONSABLE..."
                  maxLength={120}
                  className="border-b-2 border-border-heavy bg-transparent py-1 placeholder-text-muted outline-none uppercase"
                />
                <button disabled={bulkBusy || !assignee.trim()} onClick={() => bulk({ action: 'reassign', assignedTo: assignee.trim() })} className="border border-border-heavy px-2 py-1 cursor-pointer hover:bg-bg-secondary disabled:opacity-50">
                  Reasignar
                </button>
                <button onClick={() => setSelected(new Set())} className="ml-auto text-text-secondary hover:text-text-primary cursor-pointer">
                  Limpiar
                </button>
              </div>
            )}

            {/* View toggle */}
            <div className="mb-4 flex items-center justify-between font-mono text-[10px] uppercase font-bold tracking-widest">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                Seleccionar visibles
              </label>
              <div className="flex gap-2" role="group" aria-label="Vista">
                {(['cards', 'table'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    className={`px-2 py-1 border transition-colors cursor-pointer ${view === v ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                  >
                    {v === 'cards' ? 'Tarjetas' : 'Tabla'}
                  </button>
                ))}
              </div>
            </div>

            {view === 'cards' ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
              <div className="overflow-x-auto border-2 border-border-heavy bg-bg-elevated">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-border-heavy bg-bg-primary">
                      <th scope="col" className="px-3 py-2 w-8" />
                      {([
                        ['client', 'Entidad'],
                        [null, 'Normativa'],
                        ['deadline', 'Plazo'],
                        ['priority', 'Pri.'],
                        ['assigned', 'Rsp.'],
                        ['status', 'Est.'],
                      ] as [SortKey | null, string][]).map(([key, label]) => (
                        <th
                          key={label}
                          scope="col"
                          aria-sort={key && key === sort ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                          className="whitespace-nowrap px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary"
                        >
                          {key ? (
                            <button onClick={() => toggleSort(key)} className="uppercase tracking-widest cursor-pointer hover:text-text-primary">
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
                            {m.clientName} <span className="font-mono text-[10px] text-text-secondary font-normal">{m.clientCIF}</span>
                          </td>
                          <td className="px-3 py-2 font-sans text-xs max-w-xs truncate" title={m.regulatoryTitle}>{m.regulatoryTitle}</td>
                          <td className={`px-3 py-2 font-mono text-xs whitespace-nowrap ${overdue ? 'text-accent-danger font-bold' : ''}`}>{formatDate(m.deadline)}</td>
                          <td className="px-3 py-2"><PriorityBadge priority={m.priority} /></td>
                          <td className="px-3 py-2 font-mono text-[10px] uppercase">{m.assignedTo.split(' ')[0]}</td>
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
            <div className="mt-8 flex flex-col items-center gap-3 font-mono text-[10px] uppercase font-bold tracking-widest">
              <span className="text-text-secondary">Mostrando {matches.length} de {total}</span>
              {matches.length < total && (
                <button
                  onClick={() => loadMatches(true, matches.length)}
                  disabled={loadingMore}
                  className="border-2 border-border-heavy px-4 py-2 bg-bg-elevated cursor-pointer hover:bg-bg-secondary disabled:opacity-50"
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

// ─── Page: regulatory matches + ayudas views ──────────────────────────────────

export default function MatchesPage() {
  const [view, setView] = useState<MatchesView>('normativa')
  const [clientId, setClientId] = useState<string | null>(null)

  // ?view=ayudas&client=<uuid> deep-links from the clients page badge.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('view') === 'ayudas') setView('ayudas')
    setClientId(params.get('client'))
  }, [])

  function changeView(next: MatchesView) {
    setView(next)
    window.history.replaceState(null, '', next === 'ayudas' ? '/matches?view=ayudas' : '/matches')
  }

  if (view === 'ayudas') {
    return (
      <main id="main-content" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
        <Navbar user={{ email: '', fullName: null, role: 'member' as const }} />
        <div className="mx-auto max-w-[1200px] px-6 py-12">
          <header className="mb-10 border-b-2 border-border-heavy pb-6">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              BDNS · Subvenciones por cliente
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Ayudas
            </h1>
          </header>
          <MatchesViewTabs view={view} onChange={changeView} />
          <AyudasView initialClientId={clientId} />
        </div>
        <Footer />
      </main>
    )
  }

  return <RegulatoryMatchesPage section={view} onSectionChange={changeView} />
}
