'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { CommandPalette, ShortcutOverlay, type PaletteAction } from '@/components/MatchesCommandPalette'
import type { ClientMatch } from '@/lib/mock-data'
import AyudasView from '@/components/AyudasView'
import MatchesViewTabs, { MATCHES_PANEL_ID, type MatchesView } from '@/components/MatchesViewTabs'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  EmptyState,
  Input,
  Kbd,
  PageHeader,
  SegmentedControl,
  Skeleton,
  StatusPill,
  Tabs,
  ToastProvider,
  useToast,
} from '@/components/ui'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

const STATUS_ICONS: Record<ClientMatch['status'], string> = {
  pendiente:  '○',
  en_curso:   '◐',
  completada: '✔',
  descartada: '✖',
}

// Tint of the status selector; workflow statuses never use red.
const STATUS_TINT: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-surface text-ink-2 border-control',
  en_curso:   'bg-info-wash text-info border-info',
  completada: 'bg-success-wash text-success border-success',
  descartada: 'bg-bg-sunken text-ink-2 border-rule-strong',
}

const ALL_STATUSES: ClientMatch['status'][] = ['pendiente', 'en_curso', 'completada', 'descartada']

const PRIORITY_LABELS: Record<Exclude<PriorityFilter, 'all'>, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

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
// ─── Status selector ──────────────────────────────────────────────────────────

/** Native select styled as a status pill: works with keyboard, touch and inside scrolling tables. */
function StatusSelect({
  matchId,
  clientName,
  currentStatus,
  onStatusChange,
}: {
  matchId: string
  clientName: string
  currentStatus: ClientMatch['status']
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
}) {
  return (
    <select
      value={currentStatus}
      aria-label={`Estado de la acción de ${clientName}`}
      onChange={(e) => onStatusChange(matchId, e.target.value as ClientMatch['status'])}
      onClick={(e) => e.stopPropagation()}
      className={`min-h-8 max-w-full cursor-pointer rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink max-sm:min-h-11 max-sm:text-base ${STATUS_TINT[currentStatus]}`}
    >
      {ALL_STATUSES.map((status) => (
        <option key={status} value={status}>
          {STATUS_ICONS[status]} {STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  )
}

// ─── Match card ───────────────────────────────────────────────────────────────

function MatchCard({
  match,
  selected,
  onToggleSelected,
  onStatusChange,
  onClick,
  onSnooze,
  focused,
}: {
  match: ClientMatch
  selected: boolean
  onToggleSelected: () => void
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onClick: () => void
  onSnooze: () => void
  focused: boolean
}) {
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <Card
      as="article"
      tone={overdue ? 'accent' : 'default'}
      headingLevel={3}
      onClick={onClick}
      data-match-id={match.id}
      aria-current={focused ? 'true' : undefined}
      className={`flex h-full cursor-pointer flex-col transition-shadow [&>div:nth-child(2)]:flex-1 hover:shadow-soft ${focused ? 'outline-2 outline-offset-2 outline-ink' : ''}`}
      kicker={
        <label className="inline-flex cursor-pointer items-center gap-2 max-sm:min-h-11" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelected}
            aria-label={`Seleccionar ${match.clientName}`}
            className="h-4 w-4 cursor-pointer accent-[var(--ds-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          <span>{match.clientCIF}</span>
        </label>
      }
      title={<span className="line-clamp-2" title={match.clientName}>{match.clientName}</span>}
      headerAside={<PriorityBadge priority={match.priority} />}
      footer={
        <div className="flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="min-w-0">
              <dt className="font-mono text-xs text-muted">Responsable</dt>
              <dd className="truncate font-medium" title={match.assignedTo}>{match.assignedTo.split(' ')[0] || '—'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="font-mono text-xs text-muted">Plazo</dt>
              <dd className={`font-mono text-sm ${overdue ? 'font-bold text-accent' : ''}`}>
                {formatDate(match.deadline)}
                {overdue && <span className="ml-1 font-sans text-xs">· Vencida</span>}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={onSnooze} title="Recordar el viernes (H)">
              Posponer
            </Button>
            <Button size="sm" variant="ghost" onClick={onClick}>
              Abrir
            </Button>
            <div className="ml-auto">
              <StatusSelect matchId={match.id} clientName={match.clientName} currentStatus={match.status} onStatusChange={onStatusChange} />
            </div>
          </div>
        </div>
      }
    >
      <p className="mb-3 border-l-2 border-rule-strong pl-3 text-sm font-medium leading-snug text-ink">
        {match.regulatoryTitle}
      </p>
      <p className="line-clamp-3 text-sm leading-relaxed text-ink-2">{match.requiredAction}</p>
    </Card>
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

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 last:mb-0">
      <p className="mb-2 border-b border-rule pb-1 font-mono text-xs tracking-wider text-muted">{label}</p>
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
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildClientEmail(match))
      setCopied(true)
      toast({ title: 'Correo copiado', text: 'Ya puedes pegarlo en tu cliente de correo.', tone: 'success', duration: 2500 })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: 'No se ha podido copiar el correo', text: 'Tu navegador ha bloqueado el portapapeles.', tone: 'warning' })
    }
  }

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={match.clientName}
      description={<span className="font-mono">{match.clientCIF}</span>}
      footer={
        <div className="flex w-full flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold">
            Estado
            <StatusSelect matchId={match.id} clientName={match.clientName} currentStatus={match.status} onStatusChange={onStatusChange} />
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={onSnooze} title="Recordar el viernes (H)">
              Posponer · viernes
            </Button>
            <Button variant="primary" onClick={copyEmail}>
              {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <PriorityBadge priority={match.priority} />
        <StatusPill status={match.status} />
        <div>
          <span className="font-mono text-xs text-muted">Responsable </span>
          <span className="text-sm font-medium">{match.assignedTo}</span>
        </div>
        <div>
          <span className="font-mono text-xs text-muted">Plazo límite </span>
          <span className={`font-mono text-sm ${overdue ? 'font-bold text-accent' : 'font-medium'}`}>
            {formatDate(match.deadline)}
            {overdue && ' · Vencida'}
          </span>
        </div>
      </div>

      {match.impactSummary && (
        <Section label="Por qué le afecta">
          <p className="whitespace-pre-wrap text-base leading-relaxed">{match.impactSummary}</p>
        </Section>
      )}

      {match.specificObligation && (
        <Section label="Obligación específica">
          <p className="whitespace-pre-wrap text-base leading-relaxed">{match.specificObligation}</p>
        </Section>
      )}

      <Section label="Normativa aplicable">
        <div className="rounded-md border-l-4 border-rule-strong bg-bg p-4">
          <p className="mb-2 text-base font-semibold leading-snug">{match.regulatoryTitle}</p>
          {match.sourceUrl && (
            <a
              href={match.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm underline underline-offset-2 hover:text-ink-2"
            >
              Ver en boe.es ↗<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          )}
        </div>
      </Section>

      <Section label="Acción requerida">
        <p className="whitespace-pre-wrap text-base leading-relaxed">{match.requiredAction}</p>
      </Section>

      {match.nonComplianceRisk && (
        <Section label="Riesgo de incumplimiento">
          <p className="whitespace-pre-wrap rounded-md bg-warning-wash p-3 text-base leading-relaxed text-ink">
            {match.nonComplianceRisk}
          </p>
        </Section>
      )}
    </Dialog>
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
  const toast = useToast()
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
    const name = matches.find((m) => m.id === matchId)?.clientName ?? selectedMatch?.clientName ?? ''

    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: matchId, status: newStatus }),
      })

      if (!res.ok) {
        toast({ title: 'No se ha podido guardar el cambio', text: 'Hemos recargado la lista.', tone: 'warning' })
        loadMatches()
      } else {
        toast({ title: 'Estado actualizado', text: `${name}: ${STATUS_LABELS[newStatus]}`, tone: 'success', duration: 2500 })
      }
    } catch {
      toast({ title: 'No se ha podido guardar el cambio', text: 'Hemos recargado la lista.', tone: 'warning' })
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
        const n = selected.size
        setAssignee('')
        await loadMatches()
        toast({ title: 'Acciones actualizadas', text: `${n} ${n === 1 ? 'expediente' : 'expedientes'}`, tone: 'success', duration: 2500 })
      } else {
        toast({ title: 'No se han podido actualizar las acciones', tone: 'warning' })
      }
    } catch {
      toast({ title: 'No se han podido actualizar las acciones', tone: 'warning' })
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
    const name = visible[i]?.clientName ?? ''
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
      if (!res.ok) {
        toast({ title: 'No se ha podido posponer', text: 'Hemos recargado la lista.', tone: 'warning' })
        loadMatches()
      } else {
        toast({ title: 'Pospuesto hasta el viernes', text: name, tone: 'neutral', duration: 2500 })
      }
    } catch {
      toast({ title: 'No se ha podido posponer', text: 'Hemos recargado la lista.', tone: 'warning' })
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
  const hasActiveFilters = filters.status !== 'all' || filters.priority !== 'all' || filters.overdueOnly || !!filters.search || !!regulationFilter

  // Active filter chips (scope is shown by the tabs, not as a chip)
  const chips: { key: string; label: string; clear: () => void }[] = []
  if (filters.status !== 'all')
    chips.push({ key: 'status', label: `Estado: ${STATUS_LABELS[filters.status]}`, clear: () => patchFilters({ status: 'all' }) })
  if (filters.priority !== 'all')
    chips.push({ key: 'priority', label: `Prioridad: ${PRIORITY_LABELS[filters.priority]}`, clear: () => patchFilters({ priority: 'all' }) })
  if (filters.overdueOnly)
    chips.push({ key: 'overdue', label: 'Vencidas', clear: () => patchFilters({ overdueOnly: false }) })
  if (filters.search)
    chips.push({ key: 'search', label: `Búsqueda: ${filters.search}`, clear: () => patchFilters({ search: '' }) })

  const navUser = currentUser ?? { email: '', fullName: null, role: 'member' as const }
  return (
    <main id="main-content" className="min-h-screen bg-bg text-ink">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          kicker="Expedientes · Estado"
          title="Acciones y seguimiento"
          description={
            <>
              <span className="font-mono">{total}</span> {total === 1 ? 'expediente' : 'expedientes'}
              {overdueCount > 0 && (
                <>
                  {' · '}
                  <Badge tone="accent">{overdueCount} {overdueCount === 1 ? 'vencida' : 'vencidas'}</Badge>
                </>
              )}
            </>
          }
          actions={
            <>
              <Link
                href="/matches/tablero"
                className="inline-flex min-h-8 items-center rounded-md border border-control bg-surface px-3 text-sm text-ink hover:bg-bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                Tablero
              </Link>
              <Button size="sm" variant="secondary" onClick={() => { setHelpOpen(false); setPaletteOpen(true) }}>
                Comandos <Kbd aria-hidden="true">⌘K</Kbd>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setHelpOpen(true)}>
                Atajos <Kbd aria-hidden="true">?</Kbd>
              </Button>
            </>
          }
        />

        <MatchesViewTabs view={section} onChange={onSectionChange} />

        <div id={MATCHES_PANEL_ID} role="tabpanel" aria-labelledby={`tab-${section}`}>
          {regulationFilter && (
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-md border border-rule bg-surface p-3 text-sm">
              <span className="text-ink-2">Filtrado por normativa:</span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {matches.find((m) => m.regulatoryItemId === regulationFilter)?.regulatoryTitle ?? regulationFilter}
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setRegulationFilter(null)
                  window.history.replaceState(null, '', '/matches')
                }}
              >
                Quitar ✕
              </Button>
            </div>
          )}

          {/* Scope tabs + saved views */}
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <Tabs<Scope>
              label="Ámbito"
              value={filters.scope}
              onChange={(v) => (v === 'mine' ? showMine() : patchFilters({ scope: 'team' }))}
              items={[
                { value: 'mine', label: `Mis acciones${filters.scope === 'mine' ? ` (${mineCount})` : ''}` },
                { value: 'team', label: 'Equipo' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted">Vistas</span>
              {savedViews.map((v) => (
                <span key={v.id} className="inline-flex items-stretch overflow-hidden rounded-full border border-rule-strong bg-surface text-xs">
                  <button
                    type="button"
                    onClick={() => setFilters(v.filters)}
                    className="min-h-8 px-3 py-1 font-medium hover:bg-bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink max-sm:min-h-11"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteView(v.id)}
                    aria-label={`Eliminar vista ${v.name}`}
                    className="border-l border-rule px-2.5 text-ink-2 hover:bg-bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink max-sm:min-w-11"
                  >
                    ×
                  </button>
                </span>
              ))}
              {savingView ? (
                <form
                  onSubmit={(e) => { e.preventDefault(); saveCurrentView() }}
                  className="flex flex-wrap items-end gap-2"
                >
                  <Input
                    small
                    autoFocus
                    label="Nombre de la vista"
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    maxLength={40}
                  />
                  <Button type="submit" size="sm" variant="primary">Guardar</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setSavingView(false); setViewName('') }}>
                    Cancelar
                  </Button>
                </form>
              ) : (
                <Chip onClick={() => setSavingView(true)}>+ Guardar vista</Chip>
              )}
            </div>
          </div>

          {/* Search & filters */}
          <Card className="mb-6">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
              <Input
                wrapperClassName="w-full xl:w-2/5"
                type="search"
                label="Buscar"
                placeholder="Cliente, CIF, disposición, acción o responsable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="flex flex-col gap-5 md:flex-row md:flex-wrap xl:justify-end">
                <div className="flex flex-col gap-2" role="group" aria-labelledby="flt-status">
                  <span id="flt-status" className="font-mono text-xs text-muted">Estado de la acción</span>
                  <div className="flex flex-wrap gap-2">
                    {(['all', 'pendiente', 'en_curso', 'completada', 'descartada'] as const).map((s) => (
                      <Chip key={s} pressed={statusFilter === s} onClick={() => setStatusFilter(s)}>
                        {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-2" role="group" aria-labelledby="flt-priority">
                  <span id="flt-priority" className="font-mono text-xs text-muted">Nivel de prioridad</span>
                  <div className="flex flex-wrap gap-2">
                    {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                      <Chip key={p} pressed={priorityFilter === p} onClick={() => setPriorityFilter(p)}>
                        {p === 'all' ? 'Todas' : PRIORITY_LABELS[p]}
                      </Chip>
                    ))}
                    <Chip pressed={filters.overdueOnly} onClick={() => patchFilters({ overdueOnly: !filters.overdueOnly })}>
                      Vencidas
                    </Chip>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Active filter chips */}
          {chips.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filtros activos">
              {chips.map((c) => (
                <Chip key={c.key} onClick={c.clear} aria-label={`Quitar filtro ${c.label}`}>
                  {c.label} <span aria-hidden="true">×</span>
                </Chip>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setFilters((prev) => ({ ...DEFAULT_FILTERS, scope: prev.scope }))}>
                Limpiar todo
              </Button>
            </div>
          )}

          {/* Status summary */}
          {!loading && (total > 0 || matches.length > 0) && (
            <div className="mb-6 flex flex-wrap items-center gap-2" aria-label="Resumen por estado" role="group">
              <StatusPill status="pendiente" label={`${pendingCount} Pendientes`} />
              <StatusPill status="en_curso" label={`${inProgressCount} En curso`} />
              <StatusPill status="completada" label={`${completedCount} Completadas`} />
            </div>
          )}

          {/* Content */}
          {loading ? (
            <div role="status">
              <span className="sr-only">Recuperando acciones…</span>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Card key={i}>
                    <Skeleton width="40%" height={12} />
                    <div className="mt-3"><Skeleton width="80%" height={22} /></div>
                    <div className="mt-4"><Skeleton width="100%" height={48} /></div>
                  </Card>
                ))}
              </div>
            </div>
          ) : error ? (
            <div role="alert">
              <EmptyState
                icon="!"
                title="No se han podido cargar las acciones."
                action={<Button variant="primary" onClick={() => { setLoading(true); loadMatches() }}>Reintentar</Button>}
              >
                Comprueba tu conexión e inténtalo de nuevo.
              </EmptyState>
            </div>
          ) : visible.length === 0 ? (
            matches.length === 0 && !hasActiveFilters ? (
              <EmptyState title="No hay acciones registradas">
                Cuando una novedad normativa afecte a uno de tus clientes, la acción aparecerá aquí.
              </EmptyState>
            ) : (
              <EmptyState
                title="Sin resultados"
                action={
                  <Button variant="secondary" onClick={() => { setSearch(''); setStatusFilter('all'); setPriorityFilter('all') }}>
                    Limpiar filtros
                  </Button>
                }
              >
                El registro no arroja coincidencias. Prueba con otro término de búsqueda o amplía los filtros de estado y prioridad.
              </EmptyState>
            )
          ) : (
            <>
              {/* Bulk action bar */}
              {selected.size > 0 && (
                <Card raised className="sticky top-16 z-10 mb-4">
                  <div className="flex flex-wrap items-end gap-2">
                    <Badge tone="info">{selected.size} {selected.size === 1 ? 'seleccionada' : 'seleccionadas'}</Badge>
                    <Button size="sm" disabled={bulkBusy} onClick={() => bulk({ action: 'status', status: 'completada' })}>
                      Marcar hecha
                    </Button>
                    <Button size="sm" disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(1) })}>
                      Posponer 1 día
                    </Button>
                    <Button size="sm" disabled={bulkBusy} onClick={() => bulk({ action: 'snooze', until: snoozeDays(7) })}>
                      Posponer 1 semana
                    </Button>
                    <Input
                      small
                      label="Responsable"
                      type="text"
                      value={assignee}
                      onChange={(e) => setAssignee(e.target.value)}
                      maxLength={120}
                    />
                    <Button size="sm" disabled={bulkBusy || !assignee.trim()} onClick={() => bulk({ action: 'reassign', assignedTo: assignee.trim() })}>
                      Reasignar
                    </Button>
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelected(new Set())}>
                      Limpiar selección
                    </Button>
                  </div>
                </Card>
              )}

              {/* View toggle */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Checkbox label="Seleccionar visibles" checked={allSelected} onChange={toggleAll} />
                <SegmentedControl<ViewMode>
                  label="Vista"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: 'cards', label: 'Tarjetas' },
                    { value: 'table', label: 'Tabla' },
                  ]}
                />
              </div>

              {view === 'cards' ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visible.map((match) => (
                    <MatchCard
                      key={match.id}
                      match={match}
                      selected={selected.has(match.id)}
                      onToggleSelected={() => toggleOne(match.id)}
                      onStatusChange={handleStatusChange}
                      onClick={() => { setFocusedId(match.id); setSelectedMatch(match) }}
                      onSnooze={() => snoozeOne(match.id)}
                      focused={match.id === focusedId}
                    />
                  ))}
                </div>
              ) : (
                <Card flush className="overflow-hidden">
                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de acciones, desplazable">
                    <table className="w-full min-w-[820px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-rule bg-bg">
                          <th scope="col" className="w-10 px-3 py-2"><span className="sr-only">Seleccionar</span></th>
                          {([
                            ['client', 'Entidad'],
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
                              className="whitespace-nowrap px-3 py-2 font-mono text-xs font-normal tracking-wider text-muted"
                            >
                              {key ? (
                                <button
                                  type="button"
                                  onClick={() => toggleSort(key)}
                                  className="min-h-8 rounded-sm hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                  {label}{key === sort ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                                </button>
                              ) : label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {visible.map((m) => {
                          const overdue = isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada'
                          return (
                            <tr
                              key={m.id}
                              data-match-id={m.id}
                              aria-current={m.id === focusedId ? 'true' : undefined}
                              onClick={() => { setFocusedId(m.id); setSelectedMatch(m) }}
                              className={`cursor-pointer hover:bg-bg ${m.id === focusedId ? 'bg-bg shadow-[inset_3px_0_0_var(--ds-ink)]' : ''}`}
                            >
                              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  label={<span className="sr-only">{`Seleccionar ${m.clientName}`}</span>}
                                  checked={selected.has(m.id)}
                                  onChange={() => toggleOne(m.id)}
                                />
                              </td>
                              <td className="min-w-[200px] px-3 py-2 text-sm">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setFocusedId(m.id); setSelectedMatch(m) }}
                                  className="rounded-sm text-left font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                                >
                                  {m.clientName}
                                </button>{' '}
                                <span className="font-mono text-xs text-muted">{m.clientCIF}</span>
                              </td>
                              <td className="max-w-[14rem] truncate px-3 py-2 text-sm" title={m.regulatoryTitle}>{m.regulatoryTitle}</td>
                              <td className={`whitespace-nowrap px-3 py-2 font-mono text-xs ${overdue ? 'font-bold text-accent' : ''}`}>
                                {formatDate(m.deadline)}
                                {overdue && <span className="font-sans"> · Vencida</span>}
                              </td>
                              <td className="px-3 py-2"><PriorityBadge priority={m.priority} /></td>
                              <td className="px-3 py-2 text-sm">{m.assignedTo.split(' ')[0] || '—'}</td>
                              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                <StatusSelect matchId={m.id} clientName={m.clientName} currentStatus={m.status} onStatusChange={handleStatusChange} />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Pagination */}
              <div className="mt-8 flex flex-col items-center gap-3">
                <span className="font-mono text-xs text-muted" role="status">Mostrando {matches.length} de {total}</span>
                {matches.length < total && (
                  <Button onClick={() => loadMatches(true, matches.length)} loading={loadingMore}>
                    {loadingMore ? 'Cargando…' : 'Cargar más'}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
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

function MatchesPageInner() {
  const [view, setView] = useState<MatchesView>('normativa')
  const [clientId, setClientId] = useState<string | null>(null)
  // The Ayudas view renders its own Navbar, so it needs the real user (name, role, initials)
  const [navUser, setNavUser] = useState<CurrentUser | null>(null)

  useEffect(() => {
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setNavUser(data as CurrentUser | null))
      .catch(() => setNavUser(null))
  }, [])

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
      <main id="main-content" className="min-h-screen bg-bg text-ink">
        <Navbar user={navUser ?? { email: '', fullName: null, role: 'member' as const }} />
        <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
          <PageHeader kicker="BDNS · Subvenciones por cliente" title="Ayudas" />
          <MatchesViewTabs view={view} onChange={changeView} />
          <div id={MATCHES_PANEL_ID} role="tabpanel" aria-labelledby={`tab-${view}`}>
            <AyudasView initialClientId={clientId} />
          </div>
        </div>
        <Footer />
      </main>
    )
  }

  return <RegulatoryMatchesPage section={view} onSectionChange={changeView} />
}

export default function MatchesPage() {
  return (
    <ToastProvider>
      <MatchesPageInner />
    </ToastProvider>
  )
}
