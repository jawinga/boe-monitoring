'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { Badge, Chip, EmptyState, PageHeader, Skeleton, ToastProvider, useToast } from '@/components/ui'
import type { ClientMatch } from '@/lib/mock-data'

type Status = ClientMatch['status']

const COLUMNS: { status: Status; label: string; empty: string }[] = [
  { status: 'pendiente', label: 'Pendiente', empty: 'Nada pendiente.' },
  { status: 'en_curso', label: 'En curso', empty: 'Nada en curso.' },
  { status: 'completada', label: 'Completada', empty: 'Aún no hay expedientes completados.' },
  { status: 'descartada', label: 'Descartada', empty: 'Nada descartado.' },
]

const STATUS_LABELS = Object.fromEntries(COLUMNS.map((c) => [c.status, c.label])) as Record<Status, string>

// Same tints as the status selector on the matches list; workflow statuses never use red.
const STATUS_TINT: Record<Status, string> = {
  pendiente: 'bg-surface text-ink-2 border-control',
  en_curso: 'bg-info-wash text-info border-info',
  completada: 'bg-success-wash text-success border-success',
  descartada: 'bg-bg-sunken text-ink-2 border-rule-strong',
}

const PAGE_LIMIT = 100
const MAX_PAGES = 20

interface CurrentUser {
  email: string
  fullName: string | null
  role: 'admin' | 'member'
}

// Same rule as the matches list: open + deadline before today.
function isOverdue(m: ClientMatch): boolean {
  if (!m.deadline || m.status === 'completada' || m.status === 'descartada') return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return new Date(m.deadline) < today
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function BoardCard({
  match,
  dragging,
  onDragStart,
  onDragEnd,
  onStatusChange,
}: {
  match: ClientMatch
  dragging: boolean
  onDragStart: (id: string) => void
  onDragEnd: () => void
  onStatusChange: (id: string, status: Status) => void
}) {
  const overdue = isOverdue(match)
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', match.id)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart(match.id)
      }}
      onDragEnd={onDragEnd}
      className={`cursor-grab rounded-md border bg-surface p-3 active:cursor-grabbing ${
        overdue ? 'border-accent' : 'border-rule'
      } ${dragging ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-medium text-ink">{match.clientName}</p>
        {overdue && <Badge tone="accent">Vencida</Badge>}
      </div>
      <p className="mt-1 line-clamp-3 break-words text-xs text-ink-2">{match.regulatoryTitle}</p>
      <dl className="mt-3 space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-ink-2">Plazo</dt>
          <dd className={`font-mono ${overdue ? 'font-bold text-accent' : ''}`}>{formatDate(match.deadline)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ink-2">Responsable</dt>
          <dd className="min-w-0 truncate">{match.assignedTo || 'Sin asignar'}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <PriorityBadge priority={match.priority} />
        {/* Keyboard / touch fallback for drag-and-drop */}
        <select
          value={match.status}
          aria-label={`Mover ${match.clientName} a otra columna`}
          onChange={(e) => onStatusChange(match.id, e.target.value as Status)}
          className={`min-h-8 max-w-full cursor-pointer rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink max-sm:min-h-11 max-sm:text-base ${STATUS_TINT[match.status]}`}
        >
          {COLUMNS.map((c) => (
            <option key={c.status} value={c.status}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
    </li>
  )
}

function Board() {
  const toast = useToast()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<Status | null>(null)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)

  const load = useCallback(async () => {
    try {
      const all: ClientMatch[] = []
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await fetch(`/api/matches?page=${page}&limit=${PAGE_LIMIT}`)
        if (!res.ok) throw new Error('fetch failed')
        const data = (await res.json()) as { items: ClientMatch[]; total: number }
        all.push(...data.items)
        if (all.length >= data.total || data.items.length === 0) break
      }
      setMatches(all)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCurrentUser(data as CurrentUser | null))
      .catch(() => setCurrentUser(null))
  }, [load])

  async function changeStatus(id: string, status: Status) {
    const current = matches.find((m) => m.id === id)
    if (!current || current.status === status) return
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)))
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id], action: 'status', status }),
      })
      if (!res.ok) throw new Error('patch failed')
      toast({ title: 'Estado actualizado', text: `${current.clientName}: ${STATUS_LABELS[status]}`, tone: 'success', duration: 2500 })
    } catch {
      toast({ title: 'No se ha podido guardar el cambio', text: 'Hemos recargado el tablero.', tone: 'warning' })
      load()
    }
  }

  const byStatus = useMemo(() => {
    const groups: Record<Status, ClientMatch[]> = { pendiente: [], en_curso: [], completada: [], descartada: [] }
    for (const m of matches) {
      if (overdueOnly && !isOverdue(m)) continue
      groups[m.status]?.push(m)
    }
    return groups
  }, [matches, overdueOnly])

  const overdueCount = useMemo(() => matches.filter(isOverdue).length, [matches])

  const navUser = currentUser ?? { email: '', fullName: null, role: 'member' as const }

  return (
    <main id="main-content" className="min-h-screen bg-bg text-ink">
      <Navbar user={navUser} />
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          kicker="Expedientes · Tablero"
          title="Tablero de seguimiento"
          description="Arrastra una tarjeta a otra columna para cambiar su estado, o usa el selector de la tarjeta."
          actions={
            <Link
              href="/matches"
              className="inline-flex min-h-11 items-center rounded-md border border-control bg-surface px-3 text-sm text-ink hover:bg-bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Ver lista
            </Link>
          }
        />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Chip pressed={overdueOnly} onClick={() => setOverdueOnly((v) => !v)}>
            Solo vencidas ({overdueCount})
          </Chip>
        </div>

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : error ? (
          <EmptyState title="No se ha podido cargar el tablero">Inténtalo de nuevo en unos instantes.</EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COLUMNS.map((col) => {
              const items = byStatus[col.status]
              return (
                <section
                  key={col.status}
                  aria-labelledby={`col-${col.status}`}
                  onDragOver={(e) => {
                    if (!draggingId) return
                    e.preventDefault()
                    setOverColumn(col.status)
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn(null)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const id = e.dataTransfer.getData('text/plain') || draggingId
                    setOverColumn(null)
                    setDraggingId(null)
                    if (id) changeStatus(id, col.status)
                  }}
                  className={`min-w-0 rounded-lg border p-3 ${
                    overColumn === col.status ? 'border-ink bg-bg-sunken' : 'border-rule bg-bg-sunken'
                  }`}
                >
                  <h2 id={`col-${col.status}`} className="mb-3 flex items-center justify-between text-sm font-medium">
                    {col.label}
                    <span className="font-mono text-xs text-ink-2" aria-label={`${items.length} expedientes`}>
                      {items.length}
                    </span>
                  </h2>
                  {items.length === 0 ? (
                    <p className="rounded-md border border-dashed border-rule-strong px-3 py-6 text-center text-xs text-ink-2">
                      {col.empty}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {items.map((m) => (
                        <BoardCard
                          key={m.id}
                          match={m}
                          dragging={draggingId === m.id}
                          onDragStart={setDraggingId}
                          onDragEnd={() => {
                            setDraggingId(null)
                            setOverColumn(null)
                          }}
                          onStatusChange={changeStatus}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </div>
      <Footer />
    </main>
  )
}

export default function TableroPage() {
  return (
    <ToastProvider>
      <Board />
    </ToastProvider>
  )
}
