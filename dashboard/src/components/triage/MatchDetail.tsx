'use client'

import { useState } from 'react'
import PriorityBadge from '@/components/PriorityBadge'
import type { ClientMatch } from '@/lib/mock-data'
import {
  ALL_STATUSES,
  STATUS_LABELS,
  deadlineLabel,
  formatDate,
  isOverdue,
  type MatchStatus,
} from '@/lib/triage'

const STATUS_KEY_HINT: Record<MatchStatus, string> = {
  pendiente: 'P',
  en_curso: 'E',
  completada: 'C',
  descartada: 'D',
}

export function buildClientEmail(match: ClientMatch): string {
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

function Section({ title, tone, children }: { title: string; tone?: 'danger'; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3
        className={`font-mono text-[10px]  tracking-normal font-medium mb-2 border-b border-border-light pb-1 ${tone === 'danger' ? 'text-accent-danger' : 'text-text-secondary'}`}
      >
        {title}
      </h3>
      <div className="font-sans text-sm leading-relaxed text-text-primary whitespace-pre-wrap">{children}</div>
    </section>
  )
}

export default function MatchDetail({
  match,
  snoozedUntil,
  onStatus,
  onSnooze,
  onUnsnooze,
  onClose,
}: {
  match: ClientMatch
  snoozedUntil: string | null
  onStatus: (status: MatchStatus) => void
  onSnooze: () => void
  onUnsnooze: () => void
  onClose: () => void
}) {
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'error'>('idle')
  const overdue = isOverdue(match)
  const rel = deadlineLabel(match.deadline)

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildClientEmail(match))
      setCopyState('ok')
    } catch {
      setCopyState('error')
    }
    setTimeout(() => setCopyState('idle'), 2500)
  }

  return (
    <article aria-label={`Detalle de ${match.clientName}`} className="rounded-lg border border-border-light bg-bg-primary">
      <header className="flex items-start justify-between gap-3 border-b border-border-heavy bg-bg-primary p-4">
        <div className="min-w-0">
          <h2 className="font-sans text-xl font-medium leading-tight">{match.clientName}</h2>
          <p className="font-mono text-xs text-text-secondary mt-1">{match.clientCIF}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PriorityBadge priority={match.priority} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="lg:hidden border border-border-heavy px-2 py-0.5 font-mono text-xs font-medium cursor-pointer hover:bg-text-primary hover:text-bg-elevated"
          >
            Cerrar
          </button>
        </div>
      </header>

      <div className="p-4">
        <div className="mb-5 grid grid-cols-2 gap-px border border-border-light bg-border-light font-mono text-[10px]  tracking-normal">
          <div className="bg-bg-elevated p-2">
            <p className="text-text-muted mb-0.5">Responsable</p>
            <p className="font-medium text-text-primary normal-case tracking-normal text-sm font-sans">{match.assignedTo || 'Sin asignar'}</p>
          </div>
          <div className={`p-2 ${overdue ? 'bg-accent-danger-bg' : 'bg-bg-elevated'}`}>
            <p className="text-text-muted mb-0.5">Plazo</p>
            <p className={`font-medium normal-case tracking-normal text-sm font-sans ${overdue ? 'text-accent-danger' : 'text-text-primary'}`}>
              {formatDate(match.deadline)}
              {rel && <span className="block text-xs font-normal">{rel}</span>}
            </p>
          </div>
        </div>

        <div role="group" aria-label="Cambiar estado" className="mb-2 flex flex-wrap gap-2">
          {ALL_STATUSES.map((s) => {
            const active = s === match.status
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => onStatus(s)}
                className={`flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-medium  tracking-normal cursor-pointer transition-colors ${
                  active
                    ? 'border-accent bg-accent-bg text-accent'
                    : 'border-border-heavy bg-bg-elevated text-text-primary hover:bg-bg-secondary'
                }`}
              >
                {STATUS_LABELS[s]}
                <kbd>{STATUS_KEY_HINT[s]}</kbd>
              </button>
            )
          })}
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2">
          {snoozedUntil ? (
            <button
              type="button"
              onClick={onUnsnooze}
              className="border border-border-heavy px-2.5 py-1 font-mono text-[11px] font-medium  tracking-normal cursor-pointer hover:bg-bg-secondary"
            >
              Aplazada hasta {formatDate(snoozedUntil)} · Reactivar
            </button>
          ) : (
            <button
              type="button"
              onClick={onSnooze}
              className="flex items-center gap-1.5 border border-border-heavy px-2.5 py-1 font-mono text-[11px] font-medium  tracking-normal cursor-pointer hover:bg-bg-secondary"
            >
              Aplazar <kbd>H</kbd>
            </button>
          )}
          <button
            type="button"
            onClick={copyEmail}
            className="border border-border-heavy bg-text-primary px-2.5 py-1 font-mono text-[11px] font-medium  tracking-normal text-bg-elevated cursor-pointer hover:bg-bg-elevated hover:text-text-primary"
          >
            {copyState === 'ok' ? 'Copiado ✓' : 'Copiar correo para el cliente'}
          </button>
          {copyState === 'error' && (
            <span role="alert" className="font-mono text-[11px] font-medium text-accent-danger">
              No se ha podido copiar. Seleccione el texto manualmente.
            </span>
          )}
        </div>

        <Section title="Por qué le afecta">
          {match.impactSummary?.trim() || 'Todavía no hay una explicación del impacto para este cliente.'}
        </Section>
        {match.specificObligation && <Section title="Obligación específica">{match.specificObligation}</Section>}
        <Section title="Normativa aplicable">
          <span className="font-medium">{match.regulatoryTitle}</span>
          {match.sourceUrl && (
            <>
              {'\n'}
              <a
                href={match.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[10px] font-medium  tracking-normal underline hover:text-text-secondary"
              >
                Ver en boe.es ↗
              </a>
            </>
          )}
        </Section>
        <Section title="Acción requerida">{match.requiredAction || 'Sin acción indicada.'}</Section>
        {match.nonComplianceRisk && (
          <Section title="Riesgo de incumplimiento" tone="danger">
            {match.nonComplianceRisk}
          </Section>
        )}
      </div>
    </article>
  )
}
