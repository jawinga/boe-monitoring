'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { AidMatchRow, AidStatus } from '@/lib/queries'
import {
  DISCARD_REASONS,
  type AidCheck,
  type AidTier,
  type DiscardReason,
  type CheckSource,
  type CheckStatus,
} from '@/lib/ayudas'
import {
  Badge,
  Button,
  Card,
  ChecklistRow,
  ChecklistRows,
  Chip,
  EmptyState,
  LinkButton,
  Input,
  Select,
  Skeleton,
  type Tone,
} from '@/components/ui'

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
  compatible: 'Encaje posible',
  por_verificar: 'Por verificar',
  descartada: 'Descartada',
}

const TIER_HEADLINES: Record<AidTier, string> = {
  compatible: 'Posible ayuda — confirma los requisitos antes de contactar al cliente',
  por_verificar: 'Faltan datos para saber si encaja',
  descartada: 'No encaja: hay requisitos que el cliente no cumple',
}

const TIER_TONE: Record<AidTier, Tone> = {
  compatible: 'success',
  por_verificar: 'warning',
  descartada: 'neutral',
}

const TIER_ICON: Record<AidTier, string> = { compatible: '✔', por_verificar: '?', descartada: '✖' }

const TIER_PANEL: Record<AidTier, string> = {
  compatible: 'border-success bg-success-wash text-success',
  por_verificar: 'border-warning bg-warning-wash text-warning',
  descartada: 'border-rule-strong bg-bg text-ink-2',
}

const CHECK_STATE: Record<CheckStatus, 'cumple' | 'no_cumple' | 'desconocido'> = {
  cumple: 'cumple',
  no_cumple: 'no_cumple',
  desconocido: 'desconocido',
}

const SUBHEAD = 'mb-1 text-xs uppercase text-muted'
// Global unlayered h1-h6 rules beat Tailwind utilities, so headings set the mono face inline.
const SUBHEAD_STYLE = { fontFamily: 'var(--ds-font-mono)', fontWeight: 400, letterSpacing: '0.05em', lineHeight: 1.4 } as const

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
  if (matched.length) lines.push('', 'Aspectos que, en una revisión preliminar, parecen encajar (sin confirmar):', ...matched.map((c) => `- ${c.label}`))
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
  return (
    <ChecklistRow
      state={CHECK_STATE[check.status]}
      label={check.label}
      source={SOURCE_LABELS[check.source]}
      clientValue={check.clientValue}
      quote={check.source === 'bases' ? check.evidenceQuote : null}
      action={
        check.status === 'desconocido' && check.needsClientField ? (
          <LinkButton
            size="sm"
            variant="secondary"
            href={`/clients?edit=${encodeURIComponent(clientId)}&field=${encodeURIComponent(check.needsClientField)}`}
            aria-label={`Añadir dato del cliente: ${check.label}`}
          >
            Añadir dato del cliente
          </LinkButton>
        ) : undefined
      }
    />
  )
}

function Checklist({ aid }: { aid: AidMatchRow }) {
  if (aid.checks.length === 0) {
    return (
      <p className="mb-4 rounded-md border border-warning bg-warning-wash p-3 text-sm text-warning">
        Requisitos por verificar: aún no se han podido comprobar uno a uno. Revisa las bases antes de contactar al cliente.
      </p>
    )
  }
  const n = (st: CheckStatus) => aid.checks.filter((c) => c.status === st).length
  return (
    <section aria-label="Requisitos" className="mb-4">
      <h4 className={SUBHEAD} style={SUBHEAD_STYLE}>
        Requisitos · {n('cumple')} cumplen · {n('no_cumple')} no cumplen · {n('desconocido')} por verificar
      </h4>
      <ChecklistRows>
        {aid.checks.map((c) => (
          <CheckRow key={c.key} check={c} clientId={aid.clientId} />
        ))}
      </ChecklistRows>
    </section>
  )
}

function Verdict({ aid }: { aid: AidMatchRow }) {
  const v = aid.verifierVerdict
  if (!v || (v.reasons.length === 0 && v.missingInfo.length === 0)) return null
  return (
    <section aria-label="Revisión automática" className="mb-4 rounded-md border border-dashed border-rule-strong bg-bg p-3 text-sm">
      <h4 className={SUBHEAD} style={SUBHEAD_STYLE}>Revisión automática (IA) — no sustituye tu criterio</h4>
      <p className="mb-1 font-semibold text-ink">{VERDICT_LABELS[v.verdict]}</p>
      {v.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-ink-2">
          {v.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {v.missingInfo.length > 0 && (
        <>
          <p className={`mt-2 ${SUBHEAD}`}>Qué verificar</p>
          <ul className="list-disc pl-5 text-ink-2">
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

function QuoteDisclosure({ quote }: { quote: string }) {
  return (
    <details className="mt-1">
      <summary className="inline-block cursor-pointer rounded-sm text-xs font-semibold text-ink-2 underline underline-offset-4">
        Ver cita de las bases
      </summary>
      <blockquote className="mt-1 rounded-r-sm border-l-2 border-rule-strong bg-bg px-3 py-2 font-serif text-sm italic leading-relaxed text-ink">
        «{quote}»
      </blockquote>
    </details>
  )
}

function AidCard({ aid, onChange }: { aid: AidMatchRow; onChange: (id: string, patch: AidPatch) => void }) {
  const [copied, setCopied] = useState(false)
  const [assignee, setAssignee] = useState(aid.assignee ?? '')
  const [askingReason, setAskingReason] = useState(false)
  const days = daysLeft(aid.deadline)
  // Urgency styling only for verified deadlines: a computed date must not push a rushed call.
  const urgent = days !== null && days < 7 && !aid.deadlineVerify
  const snoozed = aid.snoozedUntil && aid.snoozedUntil >= addDays(0)
  const canEmail = aid.tier === 'compatible'
  const emailDisabledReason =
    aid.tier === 'por_verificar' ? 'Faltan comprobaciones: revisa los datos pendientes antes de escribir al cliente' : 'Ayuda descartada: no encaja'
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
    <Card
      as="article"
      data-aid-id={aid.id}
      data-tier={aid.tier}
      tone={urgent ? 'accent' : 'default'}
      kicker={<span className="normal-case tracking-normal">{aid.clientCIF}</span>}
      title={<span className="line-clamp-2" title={aid.clientName}>{aid.clientName}</span>}
      className={`flex flex-col ${aid.tier === 'descartada' ? 'opacity-90' : ''}`}
      footer={
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Select
              small
              label="Estado"
              value={askingReason ? 'descartada' : aid.status}
              onChange={(e) => handleStatus(e.target.value as AidStatus)}
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>{STATUS_LABELS[st]}</option>
              ))}
            </Select>
            {aid.status === 'descartada' && discardLabel && (
              <p className="mt-1 text-xs text-ink-2">Motivo: {discardLabel}</p>
            )}
          </div>
          <Input
            small
            label="Responsable"
            value={assignee}
            maxLength={120}
            onChange={(e) => setAssignee(e.target.value)}
            onBlur={() => assignee !== (aid.assignee ?? '') && onChange(aid.id, { assignee: assignee || null })}
            placeholder="Sin asignar"
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange(aid.id, { snoozedUntil: reminderDate(aid.deadline) })}
            title="Recordar una semana antes del plazo"
          >
            {snoozed ? `Recordar ${formatDate(aid.snoozedUntil)}` : 'Recordar antes del plazo'}
          </Button>
          <div className="flex flex-col gap-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={copyEmail}
              disabled={!canEmail}
              aria-describedby={canEmail ? undefined : `email-why-${aid.id}`}
            >
              {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
            </Button>
            {!canEmail && (
              <span id={`email-why-${aid.id}`} className="text-xs text-ink-2">
                {emailDisabledReason}
              </span>
            )}
          </div>
        </div>
      }
    >
      <div className={`mb-4 rounded-md border-l-4 px-3 py-2 ${TIER_PANEL[aid.tier]}`}>
        <p className="font-mono text-xs uppercase tracking-wider">
          <span aria-hidden="true">{TIER_ICON[aid.tier]} </span>
          Encaje: {TIER_LABELS[aid.tier]}
        </p>
        <p className="text-sm font-semibold leading-snug">{TIER_HEADLINES[aid.tier]}</p>
      </div>

      <p className="font-serif text-lg font-medium leading-snug text-ink">{aid.title}</p>
      {aid.organo && <p className="mt-1 font-mono text-xs text-muted">{aid.organo}</p>}

      <dl className="my-4 space-y-2 text-sm">
        {hasMax ? (
          <div>
            <dt className="inline text-ink-2">Importe máximo por beneficiario: </dt>
            <dd className="inline font-mono font-medium text-ink">{aid.maxPerBeneficiaryDisplay}</dd>
            <QuoteDisclosure quote={aid.maxPerBeneficiaryQuote as string} />
          </div>
        ) : (
          <div>
            <dt className="inline text-ink-2">Importe por beneficiario: </dt>
            <dd className="inline text-ink-2">no indicado — ver bases</dd>
          </div>
        )}
        <div>
          <dt className="inline text-ink-2">Plazo de solicitud: </dt>
          <dd className="inline">
            <span className="font-mono font-medium text-ink">{formatDate(aid.deadline)}</span>
            {aid.deadlineVerify && (
              <Badge tone="warning" className="ml-2">Fecha calculada — verificar</Badge>
            )}{' '}
            <span className="text-muted" aria-hidden="true">·</span>{' '}
            <span className={urgent ? 'font-semibold text-accent' : 'text-ink-2'}>
              {urgent ? 'Menos de 7 días: ' : ''}
              {countdownLabel(days)}
            </span>
          </dd>
        </div>
        <div className="text-xs text-muted">
          <dt className="inline">Presupuesto total de la convocatoria (no es lo que recibiría el cliente): </dt>
          <dd className="inline font-mono">{presupuesto}</dd>
        </div>
      </dl>

      <Checklist aid={aid} />
      <Verdict aid={aid} />

      {(aid.urlBdns || aid.boeUrl) && (
        <div className="flex flex-wrap gap-2">
          {aid.urlBdns && <LinkButton size="sm" variant="ghost" external href={aid.urlBdns}>BDNS</LinkButton>}
          {aid.boeUrl && <LinkButton size="sm" variant="ghost" external href={aid.boeUrl}>BOE {aid.boeCve ?? ''}</LinkButton>}
        </div>
      )}

      <p className="mt-3 text-xs text-muted">{DISCLAIMER}.</p>

      {askingReason && (
        <div role="group" aria-label="Motivo del descarte" className="mt-4 rounded-md border border-rule-strong bg-bg p-3">
          <p className="mb-2 text-sm font-semibold text-ink">¿Por qué la descartas?</p>
          <div className="flex flex-wrap gap-2">
            {DISCARD_REASONS.map((r) => (
              <Chip
                key={r.value}
                onClick={() => {
                  setAskingReason(false)
                  onChange(aid.id, { status: 'descartada', discardReason: r.value })
                }}
              >
                {r.label}
              </Chip>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setAskingReason(false)}>Cancelar</Button>
          </div>
        </div>
      )}
    </Card>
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
  const urgentCount = shown.filter((a) => (daysLeft(a.deadline) ?? 99) < 7 && !a.deadlineVerify).length

  return (
    <section aria-label="Ayudas y subvenciones">
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-rule bg-surface p-3">
        <p className="text-sm text-ink-2">
          <span className="font-semibold text-ink">{countOf('compatible')} con encaje posible</span> · {countOf('por_verificar')} por verificar
        </p>
        {urgentCount > 0 && (
          <Badge tone="accent" mono>{urgentCount} con menos de 7 días</Badge>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Chip pressed={showDiscarded} onClick={() => setShowDiscarded((v) => !v)}>
            {showDiscarded ? 'Ocultar descartadas' : `Mostrar descartadas (${countOf('descartada')})`}
          </Chip>
          <Chip pressed={statusFilter === 'all'} onClick={() => setStatusFilter(statusFilter === 'open' ? 'all' : 'open')}>
            {statusFilter === 'open' ? 'Mostrar también cerradas por el equipo' : 'Solo pendientes y en curso'}
          </Chip>
          {clientId && (
            <Chip
              pressed
              onClick={() => {
                setClientId(null)
                window.history.replaceState(null, '', '/matches?view=ayudas')
              }}
            >
              Cliente: {clientName ?? clientId.slice(0, 8)} <span aria-hidden="true">✕</span>
              <span className="sr-only"> (quitar filtro)</span>
            </Chip>
          )}
        </div>
      </div>

      {loading ? (
        <div role="status" className="grid gap-5 md:grid-cols-2">
          <span className="sr-only">Cargando ayudas…</span>
          {[0, 1].map((i) => (
            <div key={i} className="rounded-lg border border-rule bg-surface p-5">
              <Skeleton width="55%" height={22} className="mb-3" />
              <Skeleton width="30%" className="mb-5" />
              <Skeleton className="mb-2" />
              <Skeleton width="80%" className="mb-2" />
              <Skeleton width="65%" />
            </div>
          ))}
        </div>
      ) : error ? (
        <p role="alert" className="rounded-md border border-accent bg-accent-wash p-3 text-sm font-semibold text-accent">
          No se pudieron cargar las ayudas.
        </p>
      ) : shown.length === 0 ? (
        <EmptyState title="Sin posibles ayudas detectadas" icon="€">
          No se han detectado posibles ayudas abiertas para tus clientes. Es una búsqueda automática sobre la BDNS y puede no incluir todas las convocatorias.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-2">
          {shown.map((aid) => (
            <AidCard key={aid.id} aid={aid} onChange={handleChange} />
          ))}
        </div>
      )}
    </section>
  )
}
