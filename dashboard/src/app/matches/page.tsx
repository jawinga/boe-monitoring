'use client'

import { Suspense, useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { ErrorState, LoadingState, EmptyFiltered } from '@/components/DataState'
import { STATUS_LABELS, PRIORITY_LABELS, boeUrl, countActions, isOverdue as isOverdueStatus } from '@/lib/labels'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso:   'bg-text-primary text-bg-elevated border-text-primary',
  completada: 'bg-bg-elevated text-text-primary border-border-heavy',
  descartada: 'bg-transparent text-text-muted border-border-light border-dashed',
}

const ALL_STATUSES: ClientMatch['status'][] = ['pendiente', 'en_curso', 'completada', 'descartada']

type StatusFilter = 'all' | ClientMatch['status']
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso) < TODAY
}

function clientEmailDraft(match: ClientMatch): string {
  const plazo = match.deadline ? ` antes del ${formatDate(match.deadline)}` : ''
  return [
    `Asunto: ${match.regulatoryTitle}: qué cambia para ${match.clientName}`,
    '',
    'Hola,',
    '',
    match.impactSummary ?? `Ha entrado en vigor una norma que afecta a ${match.clientName}: ${match.regulatoryTitle}.`,
    '',
    `Qué vamos a hacer: ${match.requiredAction}${plazo ? ` (${plazo.trim()})` : ''}.`,
    match.riskSummary ? `\nSi no se hace: ${match.riskSummary}` : '',
    '',
    'Quedamos a tu disposición para cualquier duda.',
    match.assignedTo ? `\n${match.assignedTo}` : '',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n')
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
            <span className="text-text-muted mb-1">Responsable</span>
            <span className="text-text-primary truncate max-w-full" title={match.assignedTo}>{match.assignedTo.split(' ')[0]}</span>
         </div>
         <div className={`p-2 flex flex-col justify-center items-center text-center ${overdue ? 'bg-accent-danger text-bg-elevated' : ''}`}>
            <span className={overdue ? 'text-bg-elevated opacity-80 mb-1' : 'text-text-muted mb-1'}>Plazo</span>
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
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null)
  const link = boeUrl(match.boeRef)
  const overdue = isOverdueStatus(match.deadline, match.status)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = 'auto'
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(clientEmailDraft(match))
      setCopied('ok')
    } catch {
      setCopied('error')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="match-modal-title">
      <div className="absolute inset-0 bg-bg-primary/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-3xl border-[3px] border-border-heavy bg-bg-elevated shadow-[12px_12px_0_0_rgba(10,10,10,1)] flex flex-col max-h-[90vh]">
        <div className="flex items-start justify-between gap-4 border-b-[3px] border-border-heavy p-6 bg-bg-primary">
          <div>
            <div className="flex flex-wrap gap-3 items-center mb-1">
              <h2 id="match-modal-title" className="font-serif text-3xl font-bold tracking-tight">{match.clientName}</h2>
              <PriorityBadge priority={match.priority} />
            </div>
            <p className="font-mono text-xs text-text-secondary">CIF {match.clientCIF}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 border-2 border-transparent hover:border-text-primary transition-colors cursor-pointer"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar space-y-8">
          {/* 1. The why comes first */}
          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-3 border-b border-border-light pb-2">
              Por qué le afecta
            </h3>
            {match.impactSummary ? (
              <p className="font-serif text-2xl leading-snug text-text-primary">{match.impactSummary}</p>
            ) : (
              <p className="font-sans text-base text-text-secondary">
                Esta acción todavía no tiene explicación del impacto. Consulta la norma para valorarla.
              </p>
            )}
          </section>

          {/* 2. What to do and by when */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-3 border-b border-border-light pb-2">
                Qué hay que hacer
              </h3>
              <p className="font-sans text-base leading-relaxed whitespace-pre-wrap">{match.requiredAction}</p>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-3 border-b border-border-light pb-2">
                Plazo
              </h3>
              <p className={`font-sans font-bold text-lg ${overdue ? 'text-accent-danger' : ''}`}>
                {formatDate(match.deadline)}
              </p>
              {overdue && <p className="font-mono text-[10px] uppercase tracking-widest text-accent-danger font-bold">Vencida</p>}
              <p className="font-sans text-sm text-text-secondary mt-2">Responsable: {match.assignedTo || 'Sin asignar'}</p>
            </div>
          </section>

          {/* 3. Risk */}
          {match.riskSummary && (
            <section>
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-3 border-b border-border-light pb-2">
                Riesgo si no se hace
              </h3>
              <p className="font-sans text-base leading-relaxed">{match.riskSummary}</p>
            </section>
          )}

          {/* 4. Source */}
          <section>
            <h3 className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-3 border-b border-border-light pb-2">
              Norma
            </h3>
            <div className="bg-bg-primary border-l-4 border-text-primary p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="font-sans text-base font-bold">{match.regulatoryTitle}</p>
              {link && (
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs font-bold uppercase tracking-widest underline hover:text-accent-danger"
                >
                  Ver en boe.es ↗
                </a>
              )}
            </div>
          </section>
        </div>

        <div className="border-t-[3px] border-border-heavy bg-bg-primary p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">Estado:</span>
            <StatusSelect matchId={match.id} currentStatus={match.status} onStatusChange={onStatusChange} />
          </div>
          <div className="flex items-center gap-3">
            {copied === 'ok' && <span role="status" className="font-mono text-[10px] uppercase text-accent-success font-bold">Copiado</span>}
            {copied === 'error' && <span role="alert" className="font-mono text-[10px] uppercase text-accent-danger font-bold">No se ha podido copiar</span>}
            <button
              onClick={copyEmail}
              className="font-mono text-xs font-bold uppercase tracking-widest bg-text-primary text-bg-elevated px-4 py-2 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
            >
              Copiar correo para el cliente
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function MatchesView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const initialStatus = searchParams.get('status')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatus && (ALL_STATUSES as string[]).includes(initialStatus) ? (initialStatus as StatusFilter) : 'all'
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const openId = searchParams.get('open')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [search, setSearch] = useState('')
  const [selectedMatch, setSelectedMatch] = useState<ClientMatch | null>(null)

  const loadMatches = useCallback(async () => {
    setLoadError(null)
    try {
      const res = await fetch('/api/matches')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setMatches(Array.isArray(data) ? data : data.matches ?? [])
    } catch {
      setLoadError('No se han podido cargar las acciones.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  // Deep link from the home page: /matches?open=<id> opens that action.
  useEffect(() => {
    if (!openId || matches.length === 0) return
    const target = matches.find((m) => m.id === openId)
    if (target) setSelectedMatch(target)
  }, [openId, matches])

  const closeModal = useCallback(() => {
    setSelectedMatch(null)
    if (openId) router.replace('/matches')
  }, [openId, router])

  function clearFilters() {
    setStatusFilter('all')
    setPriorityFilter('all')
    setSearch('')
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

  // Keep the open modal in sync with status changes
  const selected = selectedMatch ? matches.find((m) => m.id === selectedMatch.id) ?? selectedMatch : null

  // Filtering
  const filtered = matches.filter((m) => {
    const statusOk   = statusFilter   === 'all' || m.status   === statusFilter
    const priorityOk = priorityFilter === 'all' || m.priority === priorityFilter
    const searchOk   = !search ||
      m.clientName.toLowerCase().includes(search.toLowerCase()) ||
      m.clientCIF.toLowerCase().includes(search.toLowerCase()) ||
      m.regulatoryTitle.toLowerCase().includes(search.toLowerCase()) ||
      m.requiredAction.toLowerCase().includes(search.toLowerCase()) ||
      m.assignedTo.toLowerCase().includes(search.toLowerCase())

    return statusOk && priorityOk && searchOk
  })

  // Counts
  const pendingCount    = matches.filter((m) => m.status === 'pendiente').length
  const inProgressCount = matches.filter((m) => m.status === 'en_curso').length
  const completedCount  = matches.filter((m) => m.status === 'completada').length
  const overdueCount    = matches.filter((m) => isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada').length

  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main id="main" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              Seguimiento por cliente
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Acciones
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
             <div className="text-right">
                <p className="text-text-secondary mb-1">Total</p>
                <p className="font-bold text-text-primary">{countActions(matches.length)}</p>
             </div>
             {overdueCount > 0 && (
                <div className="text-right border-l border-border-light pl-4">
                  <p className="text-accent-danger mb-1 font-bold">Atención</p>
                  <p className="bg-accent-danger text-bg-elevated px-2 py-0.5">{overdueCount} {overdueCount === 1 ? 'vencida' : 'vencidas'}</p>
                </div>
             )}
          </div>
        </header>

        {/* Search & Filters */}
        <div className="mb-10 p-4 border border-border-heavy bg-bg-elevated gap-6 flex flex-col xl:flex-row xl:items-center justify-between">
           {/* Search */}
           <div className="font-mono text-sm w-full xl:w-2/5">
              <input
                type="text"
                placeholder="Buscar por cliente, CIF, norma, acción o responsable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar acciones" className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors"
              />
           </div>

           {/* Filter buttons */}
           <div className="flex flex-col md:flex-row gap-6 xl:w-3/5 xl:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">Estado</span>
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
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">Prioridad</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPriorityFilter(p)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === p ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {p === 'all' ? 'Todas' : PRIORITY_LABELS[p]}
                      </button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        {/* Dynamic Headers based on logic state */}
        {!loading && matches.length > 0 && (
           <div className="mb-8 p-4 border border-border-light bg-bg-primary flex flex-wrap gap-2 text-[10px] font-mono tracking-widest uppercase">
              <span className="font-bold border px-2 py-1 bg-accent-warning-bg border-accent-warning text-accent-warning">{pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}</span>
              <span className="font-bold border px-2 py-1 bg-text-primary text-bg-elevated border-text-primary">{inProgressCount} en curso</span>
              <span className="font-bold border px-2 py-1 bg-bg-elevated text-text-primary border-border-heavy">{completedCount} {completedCount === 1 ? 'completada' : 'completadas'}</span>
           </div>
        )}

        {/* Content */}
        {loading ? (
          <LoadingState label="Cargando acciones…" />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => { setLoading(true); loadMatches() }} />
        ) : matches.length === 0 ? (
          <div className="border border-border-heavy p-12 text-center bg-bg-elevated">
            <p className="font-serif text-2xl font-bold mb-2">Todavía no hay acciones</p>
            <p className="font-sans text-sm text-text-secondary">Aparecerán aquí cuando una norma del BOE afecte a alguno de tus clientes.</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyFiltered what="acción" onClear={clearFilters} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((match) => (
              <MatchCard key={match.id} match={match} onStatusChange={handleStatusChange} onClick={() => setSelectedMatch(match)} />
            ))}
          </div>
        )}
      </div>

      <Footer />

      {selected && (
        <MatchModal
          match={selected}
          onClose={closeModal}
          onStatusChange={handleStatusChange}
        />
      )}
    </main>
  )
}

export default function MatchesPage() {
  return (
    <Suspense fallback={null}>
      <MatchesView />
    </Suspense>
  )
}
