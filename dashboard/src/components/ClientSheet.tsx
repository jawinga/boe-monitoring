'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { ClientProfile } from '@/lib/queries'
import type { ClientMatch } from '@/lib/mock-data'
import { longDate, todayISO, type ClientWorkload } from '@/lib/portal'
import PriorityBadge from './PriorityBadge'
import StatusBadge from './StatusBadge'
import ClientAvatar from './ClientAvatar'
import WorkloadChip from './WorkloadChip'
import EmailDraft from './EmailDraft'

function TimelineEntry({ match }: { match: ClientMatch }) {
  const [showEmail, setShowEmail] = useState(false)
  const done = match.status === 'completada' || match.status === 'descartada'
  const overdue = !done && !!match.deadline && match.deadline < todayISO()

  return (
    <li className="relative border-l-2 border-border-heavy pb-8 pl-6 last:pb-0">
      <span
        aria-hidden="true"
        className={`absolute -left-[7px] top-1.5 h-3 w-3 border-2 border-border-heavy ${done ? 'bg-bg-elevated' : overdue ? 'bg-accent-danger' : 'bg-brand'}`}
      />
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <StatusBadge status={match.status} />
        <PriorityBadge priority={match.priority} />
        <span className={`font-mono text-[11px] font-bold ${overdue ? 'text-accent-danger' : 'text-text-secondary'}`}>
          {match.deadline ? `${overdue ? 'Venció' : 'Plazo'}: ${longDate(match.deadline)}` : 'Sin plazo'}
        </span>
      </div>
      <p className="font-serif text-xl font-bold leading-snug">{match.regulatoryTitle}</p>
      <p className="mt-1 font-sans text-sm leading-relaxed text-text-secondary">{match.requiredAction}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-[10px] font-bold uppercase tracking-widest">
        <button
          type="button"
          onClick={() => setShowEmail((v) => !v)}
          aria-expanded={showEmail}
          className="border-2 border-border-heavy px-3 py-1.5 hover:bg-brand hover:text-bg-elevated"
        >
          {showEmail ? 'Ocultar correo' : 'Preparar correo para el cliente'}
        </button>
        <Link href={`/matches?match=${encodeURIComponent(match.id)}`} className="underline">
          Abrir acción
        </Link>
        {match.sourceUrl && (
          <a href={match.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Ver en boe.es ↗
          </a>
        )}
      </div>
      {showEmail && (
        <div className="mt-4">
          <EmailDraft match={match} />
        </div>
      )}
    </li>
  )
}

/** Side sheet: client profile + per-client timeline of regulations and actions. */
export default function ClientSheet({
  client,
  workload,
  matches,
  matchesFailed,
  onRetry,
  onClose,
  onEdit,
  onDelete,
}: {
  client: ClientProfile
  workload: ClientWorkload
  matches: ClientMatch[]
  /** True when the actions could not be loaded: we say so instead of showing "0 acciones". */
  matchesFailed: boolean
  onRetry: () => void
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = 'auto'
    }
  }, [onClose])

  const timeline = [...workload.open, ...workload.closed]

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Ficha de ${client.name}`}>
      <div className="absolute inset-0 bg-bg-dark/60" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-xl flex-col border-l-[3px] border-border-heavy bg-bg-elevated">
        <header className="flex items-start justify-between gap-4 border-b-[3px] border-border-heavy bg-bg-primary p-6">
          <div className="flex min-w-0 items-center gap-4">
            <ClientAvatar name={client.name} colorKey={client.cif} size="lg" />
            <div className="min-w-0">
              <h2 className="text-2xl font-extrabold leading-tight">{client.name}</h2>
              <p className="text-sm font-semibold text-text-secondary">{client.cif}</p>
              {!matchesFailed && <div className="mt-2"><WorkloadChip workload={workload} /></div>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha"
            className="border-2 border-border-heavy px-3 py-1 font-mono text-xs font-bold hover:bg-brand hover:text-bg-elevated"
          >
            Cerrar
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <dl className="mb-8 grid grid-cols-2 gap-px border border-border-light bg-border-light text-sm">
            {[
              ['Zona', [client.provincia, client.comunidad].filter(Boolean).join(', ') || '—'],
              ['Tipo', client.entityType ?? '—'],
              ['Régimen fiscal', client.taxRegime ?? '—'],
              ['Empleados', String(client.numEmployees)],
              ['Convenio', client.convenioColectivo ?? '—'],
              ['CNAE', client.cnaeCodes.join(', ') || 'Sin CNAE'],
            ].map(([k, v]) => (
              <div key={k} className="bg-bg-primary p-3">
                <dt className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">{k}</dt>
                <dd className="font-sans font-bold">{v}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mb-4 border-b border-border-heavy pb-2 font-sans text-xs font-bold uppercase tracking-widest">
            Cronología de normativa y acciones
          </h3>

          {matchesFailed ? (
            <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-6 text-center">
              <p className="mb-3 font-mono text-xs font-bold text-accent-danger">
                No se han podido cargar las acciones de este cliente.
              </p>
              <button type="button" onClick={onRetry} className="border border-accent-danger px-4 py-2 font-mono text-[10px] font-bold uppercase text-accent-danger hover:bg-accent-danger hover:text-bg-elevated">
                Reintentar
              </button>
            </div>
          ) : timeline.length === 0 ? (
            <p className="font-sans text-sm text-text-secondary">
              Todavía no hay normativa que afecte a este cliente. Cuando el BOE publique algo relevante, aparecerá aquí.
            </p>
          ) : (
            <ol>
              {timeline.map((m) => (
                <TimelineEntry key={m.id} match={m} />
              ))}
            </ol>
          )}
        </div>

        <footer className="flex items-center justify-between border-t-[3px] border-border-heavy bg-bg-primary p-4 font-mono text-[10px] font-bold uppercase tracking-widest">
          <button type="button" onClick={onEdit} className="border-2 border-border-heavy px-4 py-2 hover:bg-brand hover:text-bg-elevated">
            Modificar datos
          </button>
          <button type="button" onClick={onDelete} className="px-4 py-2 text-accent-danger hover:bg-accent-danger hover:text-bg-elevated">
            Eliminar cliente
          </button>
        </footer>
      </aside>
    </div>
  )
}
