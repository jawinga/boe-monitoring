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
        onClick={() => setOpen(!open)}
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
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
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
                  onClick={() => {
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
}: {
  match: ClientMatch
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
}) {
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <div className={`border-[2px] bg-bg-elevated flex flex-col justify-between transition-transform hover:-translate-y-1 ${overdue ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]' : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'}`}>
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
         <div className="p-2 flex justify-center items-center">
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const router = useRouter()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [search, setSearch] = useState('')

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

        {/* Search & Filters */}
        <div className="mb-10 p-4 border border-border-heavy bg-bg-elevated gap-6 flex flex-col xl:flex-row xl:items-center justify-between">
           {/* Search */}
           <div className="font-mono text-sm w-full xl:w-2/5">
              <input
                type="text"
                placeholder="BUSCAR [CLIENTE, ACCIÓN, RES.]..."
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
                        onClick={() => setPriorityFilter(p)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === p ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {p}
                      </button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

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
              <MatchCard key={match.id} match={match} onStatusChange={handleStatusChange} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
