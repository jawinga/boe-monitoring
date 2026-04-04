'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], { bg: string; text: string }> = {
  pendiente:  { bg: '#fef3c7', text: '#92400e' },
  en_curso:   { bg: '#dbeafe', text: '#1e40af' },
  completada: { bg: '#d1fae5', text: '#065f46' },
  descartada: { bg: '#f5f5f4', text: '#6b7280' },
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
  const style = STATUS_STYLES[currentStatus]

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-opacity hover:opacity-80"
        style={{ backgroundColor: style.bg, color: style.text }}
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
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          {/* Dropdown */}
          <div
            className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-lg shadow-lg"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
            role="listbox"
            aria-label="Cambiar estado"
          >
            {ALL_STATUSES.map((status) => {
              const s = STATUS_STYLES[status]
              const isActive = status === currentStatus
              return (
                <button
                  key={status}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    if (status !== currentStatus) {
                      onStatusChange(matchId, status)
                    }
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    color: isActive ? s.text : '#6b7280',
                    backgroundColor: isActive ? s.bg : 'transparent',
                  }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = '#f5f5f4' }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = 'transparent' }}
                >
                  <span
                    className="h-2 w-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: s.text }}
                    aria-hidden="true"
                  />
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
    <div
      className="rounded-xl p-5 transition-shadow duration-200 hover:shadow-md"
      style={{
        backgroundColor: '#ffffff',
        border: `1px solid ${overdue ? '#fecaca' : '#e5e5e5'}`,
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
      }}
    >
      {/* Header */}
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: '#1a1a1a' }}>
            {match.clientName}
          </p>
          <p className="font-mono text-xs" style={{ color: '#9ca3af' }}>{match.clientCIF}</p>
        </div>
        <PriorityBadge priority={match.priority} />
      </div>

      {/* Regulatory reference */}
      <p className="mb-2 text-xs font-medium" style={{ color: '#1E40AF' }}>{match.regulatoryTitle}</p>

      {/* Action */}
      <p className="mb-4 text-sm leading-relaxed line-clamp-3" style={{ color: '#6b7280', lineHeight: 1.65 }}>
        {match.requiredAction}
      </p>

      {/* Footer */}
      <div
        className="flex items-center justify-between gap-3 pt-3"
        style={{ borderTop: '1px solid #f5f5f4' }}
      >
        <div className="flex items-center gap-3 text-xs min-w-0">
          {/* Assignee */}
          {match.assignedTo && (
            <div className="flex items-center gap-1.5">
              <div
                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white flex-shrink-0"
                style={{ backgroundColor: '#1E40AF' }}
                aria-hidden="true"
              >
                {match.assignedTo.split(' ').map((w) => w[0]).join('').slice(0, 2)}
              </div>
              <span className="truncate" style={{ color: '#6b7280' }}>{match.assignedTo}</span>
            </div>
          )}

          {/* Deadline */}
          {match.deadline && (
            <span
              className="font-medium flex-shrink-0"
              style={{ color: overdue ? '#ef4444' : '#9ca3af' }}
            >
              {overdue && (
                <svg className="inline mr-0.5 -mt-0.5" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              )}
              {formatDate(match.deadline)}
            </span>
          )}
        </div>

        <StatusSelect
          matchId={match.id}
          currentStatus={match.status}
          onStatusChange={onStatusChange}
        />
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
    // Optimistic update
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
        // Revert on failure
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

  const filterBtnBase: React.CSSProperties = {
    border: '1px solid #e5e5e5',
    borderRadius: '9999px',
    padding: '4px 14px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 200ms',
  }

  function filterStyle(active: boolean, activeColor = '#1E40AF'): React.CSSProperties {
    return active
      ? { ...filterBtnBase, backgroundColor: activeColor, color: '#ffffff', borderColor: activeColor }
      : { ...filterBtnBase, backgroundColor: '#ffffff', color: '#6b7280' }
  }

  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Header */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            Coincidencias y acciones
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
            {matches.length} en total · {pendingCount} pendientes · {inProgressCount} en curso · {completedCount} completadas
            {overdueCount > 0 && (
              <span className="ml-1 font-medium" style={{ color: '#ef4444' }}>
                · {overdueCount} vencidas
              </span>
            )}
          </p>
        </header>

        {/* Search */}
        <div className="mb-4 relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2"
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por cliente, CIF, normativa, acción o responsable..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg py-2.5 pl-10 pr-4 text-sm"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e5e5e5',
              color: '#1a1a1a',
              outline: 'none',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e5e5' }}
          />
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-4">
          <div className="flex flex-wrap gap-2">
            <span className="py-1 text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>Estado:</span>
            {(['all', 'pendiente', 'en_curso', 'completada', 'descartada'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                style={filterStyle(statusFilter === s)}
              >
                {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="py-1 text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>Prioridad:</span>
            {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                style={filterStyle(priorityFilter === p)}
              >
                {p === 'all' ? 'Todas' : p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Summary stats */}
        {!loading && matches.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-3">
            {[
              { label: 'Pendientes', count: pendingCount,    bg: '#fef3c7', text: '#92400e' },
              { label: 'En curso',   count: inProgressCount, bg: '#dbeafe', text: '#1e40af' },
              { label: 'Completadas',count: completedCount,  bg: '#d1fae5', text: '#065f46' },
              ...(overdueCount > 0 ? [{ label: 'Vencidas', count: overdueCount, bg: '#fef2f2', text: '#dc2626' }] : []),
            ].map(({ label, count, bg, text }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-full px-4 py-1.5"
                style={{ backgroundColor: bg }}
              >
                <span className="text-lg font-bold" style={{ color: text, lineHeight: 1 }}>{count}</span>
                <span className="text-sm font-medium" style={{ color: text }}>{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div
              className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: '#dbeafe', borderTopColor: '#1E40AF' }}
              aria-label="Cargando..."
            />
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="rounded-xl p-12 text-center"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
          >
            <p className="text-sm" style={{ color: '#9ca3af' }}>
              {matches.length === 0
                ? 'No hay coincidencias registradas todavía.'
                : 'No hay coincidencias con los filtros seleccionados.'
              }
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
