'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { AidMatchRow, AidStatus } from '@/lib/queries'

const STATUS_LABELS: Record<AidStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}
const ALL_STATUSES: AidStatus[] = ['pendiente', 'en_curso', 'completada', 'descartada']

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/** Whole days from today to the deadline (negative = already closed). */
export function daysLeft(iso: string | null): number | null {
  if (!iso) return null
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const target = new Date(iso + 'T12:00:00')
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

function countdownLabel(days: number | null): string {
  if (days === null) return 'sin plazo'
  if (days < 0) return 'cerrada'
  if (days === 0) return 'último día'
  return `quedan ${days} ${days === 1 ? 'día' : 'días'}`
}

function addDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Reminder date: 7 days before the deadline, or tomorrow if that already passed. */
function reminderDate(deadline: string | null): string {
  const left = daysLeft(deadline)
  if (left === null || left <= 7) return addDays(1)
  return addDays(left - 7)
}

export function buildAidEmail(aid: AidMatchRow): string {
  const lines = [
    `Asunto: Ayuda disponible para ${aid.clientName}: ${aid.title}`,
    '',
    'Estimado cliente:',
    '',
    `Hemos detectado una convocatoria de ayudas que puede interesar a ${aid.clientName}:`,
    aid.title,
    '',
    `Importe total de la convocatoria: ${aid.amountDisplay}`,
    `Plazo de solicitud: hasta el ${formatDate(aid.deadline)}${aid.deadlineVerify ? ' (fecha por confirmar)' : ''}`,
  ]
  if (aid.organo) lines.push(`Órgano convocante: ${aid.organo}`)
  if (aid.fitReasons.length) lines.push('', 'Por qué creemos que encaja:', ...aid.fitReasons.map((r) => `- ${r}`))
  if (aid.failedRequirements.length)
    lines.push('', 'A verificar antes de solicitar:', ...aid.failedRequirements.map((r) => `- ${r}`))
  if (aid.urlBdns) lines.push('', `Ficha en BDNS: ${aid.urlBdns}`)
  if (aid.boeUrl) lines.push(`Extracto en el BOE: ${aid.boeUrl}`)
  lines.push('', 'Si le interesa, nos encargamos de preparar la solicitud.', '', 'Un saludo.')
  return lines.join('\n')
}

function AidCard({
  aid,
  onChange,
}: {
  aid: AidMatchRow
  onChange: (id: string, patch: { status?: AidStatus; assignee?: string | null; snoozedUntil?: string | null }) => void
}) {
  const [copied, setCopied] = useState(false)
  const [assignee, setAssignee] = useState(aid.assignee ?? '')
  const days = daysLeft(aid.deadline)
  const urgent = days !== null && days < 7
  const snoozed = aid.snoozedUntil && aid.snoozedUntil >= addDays(0)

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildAidEmail(aid))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <article
      data-aid-id={aid.id}
      className={`border-[2px] bg-bg-elevated flex flex-col justify-between ${
        urgent
          ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]'
          : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'
      }`}
    >
      <div className="p-5">
        <div className="mb-3">
          <h3 className="font-serif text-2xl font-bold leading-tight uppercase line-clamp-2" title={aid.clientName}>
            {aid.clientName}
          </h3>
          <p className="font-mono text-sm border-b border-border-light inline-block pb-px mt-1">{aid.clientCIF}</p>
        </div>

        <p className="mb-1 text-xs font-bold text-text-primary uppercase tracking-wide border-l-2 border-text-primary pl-2 bg-bg-primary p-2">
          {aid.title}
        </p>
        {aid.organo && (
          <p className="mb-4 font-mono text-[10px] uppercase tracking-widest text-text-secondary">{aid.organo}</p>
        )}

        <p className="mb-3 font-mono text-sm font-bold text-text-primary">
          hasta {aid.amountDisplay} · solicitar antes del {formatDate(aid.deadline)}
          {aid.deadlineVerify && <span className="text-accent-warning"> (verificar)</span>} ·{' '}
          <span className={urgent ? 'text-accent-danger' : ''}>{countdownLabel(days)}</span>
        </p>

        <div className="mb-3 flex flex-wrap gap-1">
          {aid.fitReasons.map((r) => (
            <span key={r} className="font-mono text-[10px] bg-bg-primary border border-border-light px-1.5 py-0.5 font-bold">
              {r}
            </span>
          ))}
        </div>
        {aid.fitReasons.length > 0 && (
          <p className="mb-3 text-sm text-text-secondary leading-relaxed">
            Encaja porque: {aid.fitReasons.map((r) => r.replace(/^[^:]+:\s*/, '')).join('; ')}.
          </p>
        )}
        {aid.failedRequirements.length > 0 && (
          <p className="mb-3 text-sm text-accent-warning leading-relaxed border border-accent-warning p-2">
            Verificar antes de llamar: {aid.failedRequirements.join('; ')}.
          </p>
        )}

        <div className="flex flex-wrap gap-3 font-mono text-[10px] uppercase font-bold tracking-widest">
          {aid.urlBdns && (
            <a href={aid.urlBdns} target="_blank" rel="noopener noreferrer" className="border-b-2 border-border-light hover:border-text-primary">
              BDNS ↗
            </a>
          )}
          {aid.boeUrl && (
            <a href={aid.boeUrl} target="_blank" rel="noopener noreferrer" className="border-b-2 border-border-light hover:border-text-primary">
              BOE {aid.boeCve ?? ''} ↗
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-t-2 border-border-heavy bg-bg-primary p-3 text-[10px] uppercase font-mono font-bold tracking-widest">
        <label className="flex flex-col gap-1">
          <span className="text-text-muted">Estado</span>
          <select
            value={aid.status}
            onChange={(e) => onChange(aid.id, { status: e.target.value as AidStatus })}
            className="border border-border-heavy bg-bg-elevated px-1 py-1"
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-text-muted">Responsable</span>
          <input
            value={assignee}
            maxLength={120}
            onChange={(e) => setAssignee(e.target.value)}
            onBlur={() => assignee !== (aid.assignee ?? '') && onChange(aid.id, { assignee: assignee || null })}
            placeholder="Sin asignar"
            className="border border-border-heavy bg-bg-elevated px-1 py-1 normal-case"
          />
        </label>
        <button
          onClick={() => onChange(aid.id, { snoozedUntil: reminderDate(aid.deadline) })}
          className="mt-2 border border-border-light px-2 py-1 text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
          title="Recordar una semana antes del plazo"
        >
          {snoozed ? `Recordar ${formatDate(aid.snoozedUntil)}` : 'Recordar antes del plazo'}
        </button>
        <button
          onClick={copyEmail}
          className="mt-2 border border-border-heavy px-2 py-1 hover:bg-text-primary hover:text-bg-elevated cursor-pointer"
        >
          {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
        </button>
      </div>
    </article>
  )
}

export default function AyudasView({ initialClientId }: { initialClientId?: string | null }) {
  const router = useRouter()
  const [items, setItems] = useState<AidMatchRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [clientId, setClientId] = useState<string | null>(initialClientId ?? null)
  const [statusFilter, setStatusFilter] = useState<'open' | 'all'>('open')

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const qs = new URLSearchParams()
      if (clientId) qs.set('client', clientId)
      if (statusFilter === 'open') qs.set('open', '1')
      const res = await fetch(`/api/aid-matches?${qs}`)
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setItems(Array.isArray(data.items) ? data.items : [])
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [clientId, statusFilter, router])

  useEffect(() => {
    load()
  }, [load])

  async function handleChange(
    id: string,
    patch: { status?: AidStatus; assignee?: string | null; snoozedUntil?: string | null },
  ) {
    const previous = items
    setItems((cur) => cur.map((a) => (a.id === id ? { ...a, ...patch } : a)))
    try {
      const res = await fetch('/api/aid-matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch {
      setItems(previous)
    }
  }

  const clientName = useMemo(
    () => (clientId ? items.find((a) => a.clientId === clientId)?.clientName : null),
    [clientId, items],
  )
  const urgentCount = items.filter((a) => (daysLeft(a.deadline) ?? 99) < 7).length

  return (
    <section aria-label="Ayudas y subvenciones">
      <div className="mb-6 flex flex-wrap items-center gap-4 border border-border-heavy bg-bg-elevated p-3 font-mono text-[10px] uppercase font-bold tracking-widest">
        <span className="text-text-secondary">{items.length} ayudas abiertas</span>
        {urgentCount > 0 && (
          <span className="bg-accent-danger text-bg-elevated px-2 py-0.5">{urgentCount} con menos de 7 días</span>
        )}
        <button
          onClick={() => setStatusFilter(statusFilter === 'open' ? 'all' : 'open')}
          className="ml-auto border border-border-light px-2 py-1 cursor-pointer hover:border-text-primary"
        >
          {statusFilter === 'open' ? 'Mostrar también cerradas por el equipo' : 'Solo pendientes y en curso'}
        </button>
        {clientId && (
          <button
            onClick={() => {
              setClientId(null)
              window.history.replaceState(null, '', '/matches?view=ayudas')
            }}
            className="border border-text-primary px-2 py-1 cursor-pointer"
          >
            Cliente: {clientName ?? clientId.slice(0, 8)} ✕
          </button>
        )}
      </div>

      {loading ? (
        <p className="font-mono text-sm text-text-secondary">Cargando ayudas…</p>
      ) : error ? (
        <p className="font-mono text-sm text-accent-danger">No se pudieron cargar las ayudas.</p>
      ) : items.length === 0 ? (
        <p className="border border-border-heavy bg-bg-elevated p-6 font-mono text-sm text-text-secondary">
          No hay ayudas abiertas para tus clientes. Se actualizan cada día tras consultar la BDNS.
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {items.map((aid) => (
            <AidCard key={aid.id} aid={aid} onChange={handleChange} />
          ))}
        </div>
      )}
    </section>
  )
}
