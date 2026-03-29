'use client'

import { useState, useEffect } from 'react'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], { bg: string; text: string }> = {
  pendiente:   { bg: '#fef3c7', text: '#92400e' },
  en_curso:    { bg: '#dbeafe', text: '#1e40af' },
  completada:  { bg: '#d1fae5', text: '#065f46' },
  descartada:  { bg: '#f5f5f4', text: '#6b7280' },
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:   'Pendiente',
  en_curso:    'En curso',
  completada:  'Completada',
  descartada:  'Descartada',
}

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

// ─── Match card ───────────────────────────────────────────────────────────────

function MatchCard({ match }: { match: ClientMatch }) {
  const overdue = isOverdue(match.deadline)
  const statusStyle = STATUS_STYLES[match.status]

  return (
    <div
      className="rounded-xl p-5 transition-shadow duration-200 hover:shadow-md cursor-default"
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

        <span
          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap flex-shrink-0"
          style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
        >
          {STATUS_LABELS[match.status]}
        </span>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [user, setUser] = useState<{ email: string; fullName: string | null; role: 'admin' | 'member' } | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [matchesRes, userRes] = await Promise.all([
          fetch('/api/matches'),
          fetch('/api/stats'),
        ])
        if (matchesRes.ok) {
          const data = await matchesRes.json()
          setMatches(Array.isArray(data) ? data : data.matches ?? [])
        }
        // User info comes from a separate endpoint in a real app;
        // here we show a minimal fallback from the stats shape
        setUser({ email: '', fullName: null, role: 'member' })
      } catch {
        setUser({ email: '', fullName: null, role: 'member' })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = matches.filter((m) => {
    const statusOk   = statusFilter   === 'all' || m.status   === statusFilter
    const priorityOk = priorityFilter === 'all' || m.priority === priorityFilter
    return statusOk && priorityOk
  })

  const pendingCount   = matches.filter((m) => m.status === 'pendiente').length
  const inProgressCount = matches.filter((m) => m.status === 'en_curso').length
  const overdueCount   = matches.filter((m) => isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada').length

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

  if (!user) return null

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={user} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Header */}
        <header className="mb-8">
          <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            Coincidencias y acciones
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
            {matches.length} en total · {pendingCount} pendientes · {inProgressCount} en curso
            {overdueCount > 0 && (
              <span className="ml-1 font-medium" style={{ color: '#ef4444' }}>
                · {overdueCount} vencidas
              </span>
            )}
          </p>
        </header>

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
                {p === 'all' ? 'Todas' : p}
              </button>
            ))}
          </div>
        </div>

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
              No hay coincidencias con los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
