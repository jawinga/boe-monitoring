'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { AidMatchRow, AidStatus } from '@/lib/queries'
import {
  DISCARD_REASONS,
  type AidCheck,
  type AidTier,
  type DiscardReason,
  type CheckSource,
  type CheckStatus,
} from '@/lib/ayudas'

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

const TIER_LABELS: Record<AidTier, string> = {
  compatible: 'Compatible',
  por_verificar: 'Por verificar',
  descartada: 'Descartada',
}

const TIER_HEADLINES: Record<AidTier, string> = {
  compatible: 'Posible ayuda — confirma los requisitos antes de contactar al cliente',
  por_verificar: 'Faltan datos para saber si encaja',
  descartada: 'No encaja: hay requisitos que el cliente no cumple',
}

const TIER_STYLES: Record<AidTier, string> = {
  compatible: 'border-accent-success bg-accent-success-bg text-accent-success',
  por_verificar: 'border-accent-warning bg-accent-warning-bg text-accent-warning',
  descartada: 'border-border-heavy bg-bg-primary text-text-secondary',
}

const CHECK_META: Record<CheckStatus, { icon: string; label: string; cls: string }> = {
  cumple: { icon: '✔', label: 'Cumple', cls: 'text-accent-success border-accent-success bg-accent-success-bg' },
  no_cumple: { icon: '✖', label: 'No cumple', cls: 'text-accent-danger border-accent-danger bg-accent-danger-bg' },
  desconocido: { icon: '?', label: 'Por verificar', cls: 'text-accent-warning border-accent-warning bg-accent-warning-bg' },
}

const SOURCE_LABELS: Record<CheckSource, string> = {
  bdns: 'BDNS',
  bases: 'Bases',
  perfil: 'Perfil del cliente',
}

const VERDICT_LABELS = {
  confirma: 'La revisión no ve contradicciones',
  duda: 'La revisión tiene dudas',
  rechaza: 'La revisión no recomienda esta ayuda',
} as const

export const DISCLAIMER = 'Esta información es orientativa; la concesión depende de la resolución del órgano convocante'

/** Email draft for the client. Only meant for tier 'compatible'. Never promises an amount. */
export function buildAidEmail(aid: AidMatchRow): string {
  const matched = aid.checks.filter((c) => c.status === 'cumple')
  const pending = aid.checks.filter((c) => c.status === 'desconocido')
  const lines = [
    `Asunto: Posible ayuda para ${aid.clientName}: ${aid.title}`,
    '',
    'Estimado cliente:',
    '',
    `Hemos detectado una posible ayuda que podría interesar a ${aid.clientName}:`,
    aid.title,
    '',
    `Plazo de solicitud: hasta el ${formatDate(aid.deadline)}${aid.deadlineVerify ? ' (fecha por confirmar)' : ''}`,
  ]
  if (aid.organo) lines.push(`Órgano convocante: ${aid.organo}`)
  if (matched.length) lines.push('', 'Requisitos que parece cumplir:', ...matched.map((c) => `- ${c.label}`))
  if (pending.length) lines.push('', 'Pendiente de confirmar:', ...pending.map((c) => `- ${c.label}`))
  if (aid.urlBdns) lines.push('', `Ficha en BDNS: ${aid.urlBdns}`)
  if (aid.boeUrl) lines.push(`Extracto en el BOE: ${aid.boeUrl}`)
  lines.push(
    '',
    'Si le interesa, revisamos juntos las bases y, en su caso, preparamos la solicitud.',
    '',
    DISCLAIMER,
    '',
    'Un saludo.',
  )
  return lines.join('\n')
}

function CheckRow({ check, clientId }: { check: AidCheck; clientId: string }) {
  const meta = CHECK_META[check.status]
  return (
    <li className="flex items-start gap-2 border-b border-border-light py-2 last:border-b-0">
      <span
        className={`mt-0.5 inline-flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${meta.cls}`}
      >
        <span aria-hidden="true">{meta.icon}</span>
        {meta.label}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="leading-snug text-text-primary">{check.label}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-text-secondary">
          Fuente: {SOURCE_LABELS[check.source]}
          {check.clientValue && <span className="normal-case tracking-normal"> · Cliente: {check.clientValue}</span>}
        </p>
        {check.source === 'bases' && check.evidenceQuote && (
          <details className="mt-1">
            <summary className="cursor-pointer font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary underline">
              Ver cita de las bases
            </summary>
            <blockquote className="mt-1 border-l-2 border-border-heavy bg-bg-primary p-2 text-xs italic leading-relaxed text-text-primary">
              «{check.evidenceQuote}»
            </blockquote>
          </details>
        )}
        {check.status === 'desconocido' && check.needsClientField && (
          <Link
            href={`/clients?edit=${encodeURIComponent(clientId)}&field=${encodeURIComponent(check.needsClientField)}`}
            aria-label={`Añadir dato del cliente: ${check.label}`}
            className="mt-1 inline-block border border-accent-warning px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-accent-warning hover:bg-accent-warning hover:text-bg-elevated"
          >
            Añadir dato del cliente
          </Link>
        )}
      </div>
    </li>
  )
}

function Checklist({ aid }: { aid: AidMatchRow }) {
  if (aid.checks.length === 0) {
    return (
      <p className="mb-3 border border-accent-warning bg-accent-warning-bg p-2 text-sm text-accent-warning">
        Requisitos por verificar: aún no se han podido comprobar uno a uno. Revisa las bases antes de contactar al cliente.
      </p>
    )
  }
  const n = (s: CheckStatus) => aid.checks.filter((c) => c.status === s).length
  return (
    <section aria-label="Requisitos" className="mb-3">
      <h4 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        Requisitos · {n('cumple')} cumplen · {n('no_cumple')} no cumplen · {n('desconocido')} por verificar
      </h4>
      <ul className="border border-border-light bg-bg-elevated px-2">
        {aid.checks.map((c) => (
          <CheckRow key={c.key} check={c} clientId={aid.clientId} />
        ))}
      </ul>
    </section>
  )
}

function Verdict({ aid }: { aid: AidMatchRow }) {
  const v = aid.verifierVerdict
  if (!v || (v.reasons.length === 0 && v.missingInfo.length === 0)) return null
  return (
    <section aria-label="Revisión automática" className="mb-3 border border-dashed border-border-heavy bg-bg-primary p-2 text-sm">
      <h4 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        Revisión automática (IA) — no sustituye tu criterio
      </h4>
      <p className="mb-1 font-bold text-text-primary">{VERDICT_LABELS[v.verdict]}</p>
      {v.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-text-primary">
          {v.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {v.missingInfo.length > 0 && (
        <>
          <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">Qué verificar</p>
          <ul className="list-disc pl-5 text-text-primary">
            {v.missingInfo.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </>
      )}
    </section>
  )
}

type AidPatch = {
  status?: AidStatus
  assignee?: string | null
  snoozedUntil?: string | null
  discardReason?: DiscardReason | null
}

function AidCard({ aid, onChange }: { aid: AidMatchRow; onChange: (id: string, patch: AidPatch) => void }) {
  const [copied, setCopied] = useState(false)
  const [assignee, setAssignee] = useState(aid.assignee ?? '')
  const [askingReason, setAskingReason] = useState(false)
  const days = daysLeft(aid.deadline)
  const urgent = days !== null && days < 7
  const snoozed = aid.snoozedUntil && aid.snoozedUntil >= addDays(0)
  const canEmail = aid.tier === 'compatible'
  const emailDisabledReason =
    aid.tier === 'por_verificar' ? 'Completa los datos pendientes' : 'Ayuda descartada: no encaja'
  const hasMax = Boolean(aid.maxPerBeneficiaryDisplay && aid.maxPerBeneficiaryQuote)
  const presupuesto = aid.presupuestoTotalDisplay ?? aid.amountDisplay

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildAidEmail(aid))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable */
    }
  }

  function handleStatus(next: AidStatus) {
    if (next === 'descartada') {
      setAskingReason(true) // never discard without a reason
      return
    }
    setAskingReason(false)
    onChange(aid.id, { status: next })
  }

  const discardLabel = DISCARD_REASONS.find((r) => r.value === aid.discardReason)?.label

  return (
    <article
      data-aid-id={aid.id}
      data-tier={aid.tier}
      className={`border-[2px] bg-bg-elevated flex flex-col justify-between ${
        urgent
          ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]'
          : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'
      } ${aid.tier === 'descartada' ? 'opacity-90' : ''}`}
    >
      <div className="p-5">
        <div className="mb-3">
          <h3 className="font-serif text-2xl font-bold leading-tight uppercase line-clamp-2" title={aid.clientName}>
            {aid.clientName}
          </h3>
          <p className="font-mono text-sm border-b border-border-light inline-block pb-px mt-1">{aid.clientCIF}</p>
        </div>

        <div className={`mb-3 border-l-4 p-2 ${TIER_STYLES[aid.tier]}`}>
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">Estado de encaje: {TIER_LABELS[aid.tier]}</p>
          <p className="text-sm font-bold leading-snug">{TIER_HEADLINES[aid.tier]}</p>
        </div>

        <p className="mb-1 text-xs font-bold text-text-primary uppercase tracking-wide border-l-2 border-text-primary pl-2 bg-bg-primary p-2">
          {aid.title}
        </p>
        {aid.organo && (
          <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-text-secondary">{aid.organo}</p>
        )}

        <dl className="mb-3 space-y-1 text-sm">
          <div>
            <dt className="inline font-bold text-text-primary">Presupuesto total de la convocatoria: </dt>
            <dd className="inline font-mono text-text-primary">{presupuesto}</dd>
          </div>
          {hasMax ? (
            <div>
              <dt className="inline font-bold text-text-primary">Importe máximo por beneficiario: </dt>
              <dd className="inline font-mono text-text-primary">{aid.maxPerBeneficiaryDisplay}</dd>
              <details className="mt-1">
                <summary className="cursor-pointer font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary underline">
                  Ver cita de las bases
                </summary>
                <blockquote className="mt-1 border-l-2 border-border-heavy bg-bg-primary p-2 text-xs italic leading-relaxed">
                  «{aid.maxPerBeneficiaryQuote}»
                </blockquote>
              </details>
            </div>
          ) : (
            <div>
              <dt className="inline font-bold text-text-primary">Importe por beneficiario: </dt>
              <dd className="inline text-text-secondary">no indicado — ver bases</dd>
            </div>
          )}
          <div>
            <dt className="inline font-bold text-text-primary">Plazo de solicitud: </dt>
            <dd className="inline font-mono text-text-primary">
              {formatDate(aid.deadline)}
              {aid.deadlineVerify && (
                <span className="ml-1 border border-accent-warning bg-accent-warning-bg px-1 text-[10px] font-bold uppercase text-accent-warning">
                  Fecha calculada — verificar
                </span>
              )}{' '}
              ·{' '}
              <span className={urgent ? 'font-bold text-accent-danger' : ''}>
                {urgent ? 'Menos de 7 días: ' : ''}
                {countdownLabel(days)}
              </span>
            </dd>
          </div>
        </dl>

        <Checklist aid={aid} />
        <Verdict aid={aid} />

        <div className="flex flex-wrap gap-3 font-mono text-[10px] uppercase font-bold tracking-widest">
          {aid.urlBdns && (
            <a href={aid.urlBdns} target="_blank" rel="noopener noreferrer" className="border-b-2 border-border-light hover:border-text-primary">
              BDNS ↗<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          )}
          {aid.boeUrl && (
            <a href={aid.boeUrl} target="_blank" rel="noopener noreferrer" className="border-b-2 border-border-light hover:border-text-primary">
              BOE {aid.boeCve ?? ''} ↗<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          )}
        </div>
      </div>

      {askingReason && (
        <div role="group" aria-label="Motivo del descarte" className="border-t-2 border-border-heavy bg-bg-primary p-3">
          <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest">¿Por qué la descartas?</p>
          <div className="flex flex-wrap gap-2">
            {DISCARD_REASONS.map((r) => (
              <button
                key={r.value}
                onClick={() => {
                  setAskingReason(false)
                  onChange(aid.id, { status: 'descartada', discardReason: r.value })
                }}
                className="border border-border-heavy bg-bg-elevated px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-text-primary hover:text-bg-elevated cursor-pointer"
              >
                {r.label}
              </button>
            ))}
            <button
              onClick={() => setAskingReason(false)}
              className="px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary underline cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-px border-t-2 border-border-heavy bg-bg-primary p-3 text-[10px] uppercase font-mono font-bold tracking-widest">
        <label className="flex flex-col gap-1">
          <span className="text-text-muted">Estado</span>
          <select
            value={askingReason ? 'descartada' : aid.status}
            onChange={(e) => handleStatus(e.target.value as AidStatus)}
            className="border border-border-heavy bg-bg-elevated px-1 py-1"
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          {aid.status === 'descartada' && discardLabel && (
            <span className="normal-case tracking-normal text-text-secondary">Motivo: {discardLabel}</span>
          )}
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
        <div className="mt-2 flex flex-col gap-1">
          <button
            onClick={copyEmail}
            disabled={!canEmail}
            aria-describedby={canEmail ? undefined : `email-why-${aid.id}`}
            className="border border-border-heavy px-2 py-1 hover:bg-text-primary hover:text-bg-elevated cursor-pointer disabled:cursor-not-allowed disabled:border-border-light disabled:text-text-secondary disabled:hover:bg-transparent disabled:hover:text-text-secondary"
          >
            {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
          </button>
          {!canEmail && (
            <span id={`email-why-${aid.id}`} className="normal-case tracking-normal font-sans text-xs font-normal text-text-secondary">
              {emailDisabledReason}
            </span>
          )}
        </div>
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
  const [showDiscarded, setShowDiscarded] = useState(false)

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

  async function handleChange(id: string, patch: AidPatch) {
    const previous = items
    setItems((cur) =>
      cur.map((a) => {
        if (a.id !== id) return a
        const next = { ...a, ...patch }
        if (patch.status && patch.status !== 'descartada') next.discardReason = null
        return next as AidMatchRow
      }),
    )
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
  const shown = useMemo(
    () => items.filter((a) => showDiscarded || a.tier !== 'descartada'),
    [items, showDiscarded],
  )
  const countOf = (t: AidTier) => items.filter((a) => a.tier === t).length
  const urgentCount = shown.filter((a) => (daysLeft(a.deadline) ?? 99) < 7).length

  return (
    <section aria-label="Ayudas y subvenciones">
      <div className="mb-6 flex flex-wrap items-center gap-4 border border-border-heavy bg-bg-elevated p-3 font-mono text-[10px] uppercase font-bold tracking-widest">
        <span className="text-text-secondary">
          {countOf('compatible')} compatibles · {countOf('por_verificar')} por verificar
        </span>
        {urgentCount > 0 && (
          <span className="bg-accent-danger text-bg-elevated px-2 py-0.5">{urgentCount} con menos de 7 días</span>
        )}
        <button
          onClick={() => setShowDiscarded((v) => !v)}
          aria-pressed={showDiscarded}
          className="ml-auto border border-border-light px-2 py-1 cursor-pointer hover:border-text-primary"
        >
          {showDiscarded ? 'Ocultar descartadas' : `Mostrar descartadas (${countOf('descartada')})`}
        </button>
        <button
          onClick={() => setStatusFilter(statusFilter === 'open' ? 'all' : 'open')}
          className="border border-border-light px-2 py-1 cursor-pointer hover:border-text-primary"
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
      ) : shown.length === 0 ? (
        <p className="border border-border-heavy bg-bg-elevated p-6 font-mono text-sm text-text-secondary">
          No hay posibles ayudas abiertas para tus clientes. Se actualizan cada día tras consultar la BDNS.
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {shown.map((aid) => (
            <AidCard key={aid.id} aid={aid} onChange={handleChange} />
          ))}
        </div>
      )}
    </section>
  )
}
