'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso:   'bg-text-primary text-bg-elevated border-text-primary',
  completada: 'bg-bg-elevated text-text-primary border-border-heavy',
  descartada: 'bg-transparent text-text-muted border-border-light border-dashed',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pdte.',
  en_curso:   'Curso',
  completada: 'Acl.',
  descartada: 'X',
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

function isAssignedTo(match: ClientMatch, user: CurrentUser | null): boolean {
  if (!user) return false
  const assignee = match.assignedTo.trim().toLowerCase()
  if (!assignee) return false
  return (
    (!!user.fullName && assignee === user.fullName.trim().toLowerCase()) ||
    (!!user.email && assignee === user.email.trim().toLowerCase())
  )
}

function isOpen(m: ClientMatch): boolean {
  return m.status !== 'completada' && m.status !== 'descartada'
}

function compareDeadline(a: ClientMatch, b: ClientMatch): number {
  if (!a.deadline && !b.deadline) return 0
  if (!a.deadline) return 1
  if (!b.deadline) return -1
  return new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso) < TODAY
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
}: {
  match: ClientMatch
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onClick: () => void
}) {
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <div 
      onClick={onClick}
      className={`cursor-pointer border-[2px] bg-bg-elevated flex flex-col justify-between transition-transform hover:-translate-y-1 ${overdue ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]' : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'}`}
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
         <div className="p-2 flex justify-center items-center" onClick={(e) => e.stopPropagation()}>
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

function MatchModal({
  match,
  onClose,
  onStatusChange,
}: {
  match: ClientMatch
  onClose: () => void
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = 'auto' }
  }, [])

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

          <div className="mb-8">
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Normativa Aplicable</p>
             <div className="bg-bg-primary border-l-4 border-text-primary p-4">
                <p className="font-sans text-lg font-bold mb-2 uppercase">{match.regulatoryTitle}</p>
                <div className="flex gap-2">
                  <span className="font-mono text-[10px] uppercase bg-bg-elevated border border-border-light px-2 py-1 font-bold tracking-widest">ID NORMA: {match.regulatoryItemId}</span>
                </div>
             </div>
          </div>

          <div>
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Acción Requerida</p>
             <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">
               {match.requiredAction}
             </p>
          </div>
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
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const router = useRouter()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [savedViews, setSavedViews] = useState<SavedView[]>([])
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [savingView, setSavingView] = useState(false)
  const [viewName, setViewName] = useState('')
  const [selectedMatch, setSelectedMatch] = useState<ClientMatch | null>(null)

  const loadMatches = useCallback(async () => {
    try {
      const res = await fetch('/api/matches')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (res.ok) {
        const data = await res.json()
        setMatches(Array.isArray(data) ? data : data.matches ?? [])
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  // Restore persisted filters + saved views, and resolve the current user
  useEffect(() => {
    const stored = readStorage<Partial<Filters>>(FILTERS_KEY)
    if (stored) setFilters({ ...DEFAULT_FILTERS, ...stored })
    setSavedViews(readStorage<SavedView[]>(VIEWS_KEY) ?? [])
    setHydrated(true)

    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data) setCurrentUser(data as CurrentUser) })
      .catch(() => {})
  }, [])

  // Persist filters across navigation
  useEffect(() => {
    if (hydrated) writeStorage(FILTERS_KEY, filters)
  }, [filters, hydrated])

  useEffect(() => {
    if (hydrated) writeStorage(VIEWS_KEY, savedViews)
  }, [savedViews, hydrated])

  function patchFilters(patch: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...patch }))
  }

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

  // Status update handler
  async function handleStatusChange(matchId: string, newStatus: ClientMatch['status']) {
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, status: newStatus } : m))
    )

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

  // Filtering
  const q = filters.search.toLowerCase()
  const filtered = matches
    .filter((m) => {
      const scopeOk    = filters.scope === 'team' || (isAssignedTo(m, currentUser) && isOpen(m))
      const statusOk   = filters.status   === 'all' || m.status   === filters.status
      const priorityOk = filters.priority === 'all' || m.priority === filters.priority
      const overdueOk  = !filters.overdueOnly || (isOverdue(m.deadline) && isOpen(m))
      const searchOk   = !q ||
        m.clientName.toLowerCase().includes(q) ||
        m.clientCIF.toLowerCase().includes(q) ||
        m.regulatoryTitle.toLowerCase().includes(q) ||
        m.requiredAction.toLowerCase().includes(q) ||
        m.assignedTo.toLowerCase().includes(q)

      return scopeOk && statusOk && priorityOk && overdueOk && searchOk
    })
  if (filters.scope === 'mine') filtered.sort(compareDeadline)

  const mineCount = matches.filter((m) => isAssignedTo(m, currentUser) && isOpen(m)).length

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

  // Counts
  const pendingCount    = matches.filter((m) => m.status === 'pendiente').length
  const inProgressCount = matches.filter((m) => m.status === 'en_curso').length
  const completedCount  = matches.filter((m) => m.status === 'completada').length
  const overdueCount    = matches.filter((m) => isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada').length

  const navUser = currentUser ?? { email: '', fullName: null, role: 'member' as const }

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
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
                <p className="font-bold text-text-primary">{matches.length} Docs</p>
             </div>
             {overdueCount > 0 && (
                <div className="text-right border-l border-border-light pl-4">
                  <p className="text-accent-danger mb-1 font-bold">ALERTA</p>
                  <p className="bg-accent-danger text-bg-elevated px-2 py-0.5">{overdueCount} VENCIDAS</p>
                </div>
             )}
          </div>
        </header>

        {/* Scope tabs + saved views */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex" role="tablist" aria-label="Ámbito">
            {([
              { id: 'mine', label: `Mis acciones${currentUser ? ` (${mineCount})` : ''}`, onClick: showMine },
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
                placeholder="BUSCAR [CLIENTE, ACCIÓN, RES.]..."
                value={filters.search}
                onChange={(e) => patchFilters({ search: e.target.value })}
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
                        onClick={() => patchFilters({ status: s })}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${filters.status === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {s === 'all' ? 'TODOS' : STATUS_LABELS[s]}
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
                        onClick={() => patchFilters({ priority: p })}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${filters.priority === p ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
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
        {!loading && matches.length > 0 && (
           <div className="mb-8 p-4 border border-border-light bg-bg-primary flex flex-wrap gap-2 text-[10px] font-mono tracking-widest uppercase">
              <span className="font-bold border px-2 py-1 bg-accent-warning-bg border-accent-warning text-accent-warning">{pendingCount} Pendientes</span>
              <span className="font-bold border px-2 py-1 bg-text-primary text-bg-elevated border-text-primary">{inProgressCount} En Curso</span>
              <span className="font-bold border px-2 py-1 bg-bg-elevated text-text-primary border-border-heavy">{completedCount} Completadas</span>
           </div>
        )}

        {/* Content */}
        {loading ? (
           <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
              Recuperando Acciones...
           </div>
        ) : filtered.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold">
              SIN RESULTADOS · EL REGISTRO NO ARROJA COINCIDENCIAS
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((match) => (
              <MatchCard key={match.id} match={match} onStatusChange={handleStatusChange} onClick={() => setSelectedMatch(match)} />
            ))}
          </div>
        )}
      </div>

      <Footer />

      {selectedMatch && (
        <MatchModal
          match={selectedMatch}
          onClose={() => setSelectedMatch(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </main>
  )
}
