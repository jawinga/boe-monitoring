import type { ReactNode } from 'react'
import type { Priority } from '@/lib/mock-data'
import { STATUS_LABELS, PRIORITY_LABELS, type MatchStatus } from '@/lib/midnight'

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="m-kbd">{children}</kbd>
}

/** Linear-style status glyph: hollow → half → check → struck. */
export function StatusIcon({ status, size = 14 }: { status: MatchStatus; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 14 14', fill: 'none', 'aria-hidden': true } as const
  switch (status) {
    case 'pendiente':
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" stroke="var(--m-text-3)" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      )
    case 'en_curso':
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" stroke="var(--m-accent)" strokeWidth="1.5" />
          <path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill="var(--m-accent)" />
        </svg>
      )
    case 'completada':
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="6.25" fill="var(--m-done)" />
          <path d="M4.3 7.2l1.9 1.9 3.5-3.9" stroke="var(--m-on-accent)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" stroke="var(--m-text-3)" strokeWidth="1.5" />
          <path d="M4.6 4.6l4.8 4.8M9.4 4.6L4.6 9.4" stroke="var(--m-text-3)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )
  }
}

export function StatusLabel({ status }: { status: MatchStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusIcon status={status} />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  )
}

const BARS: Record<Priority, number> = { alta: 3, media: 2, baja: 1, informativa: 0 }

/** Three ascending bars; the filled count encodes priority. Readable without colour. */
export function PriorityIcon({ priority }: { priority: Priority }) {
  const n = BARS[priority]
  return (
    <span className="inline-flex items-end gap-[2px]" title={`Prioridad ${PRIORITY_LABELS[priority].toLowerCase()}`} role="img" aria-label={`Prioridad ${PRIORITY_LABELS[priority].toLowerCase()}`}>
      {[5, 8, 11].map((h, i) => (
        <span
          key={h}
          style={{ height: h, width: 3, background: i < n ? 'var(--m-text)' : 'var(--m-border-strong)', borderRadius: 1 }}
        />
      ))}
    </span>
  )
}

export function SectionChip({ section }: { section: string }) {
  return <span className="m-chip" title={`Sección ${section}`}>S.{section || '—'}</span>
}

export function ErrorPanel({ title, detail, onRetry }: { title: string; detail?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto my-10 max-w-md rounded-md border border-[var(--m-border-strong)] bg-[var(--m-panel)] p-4">
      <p className="text-[13px] font-medium text-[var(--m-error)]">{title}</p>
      {detail && <p className="mt-1 text-[12px] text-[var(--m-text-2)]">{detail}</p>}
      {onRetry && (
        <button onClick={onRetry} className="m-btn mt-3">
          Reintentar
        </button>
      )}
    </div>
  )
}

export function EmptyPanel({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <div className="mx-auto my-12 max-w-sm text-center">
      <p className="text-[13px] font-medium text-[var(--m-text)]">{title}</p>
      {detail && <p className="mt-1 text-[12px] text-[var(--m-text-2)]">{detail}</p>}
      {children && <div className="mt-3 flex justify-center gap-2">{children}</div>}
    </div>
  )
}

export function SkeletonRows({ rows = 8 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="m-row flex h-9 items-center gap-3 px-4">
          <div className="h-3 w-3 animate-pulse rounded-full bg-[var(--m-raised)]" />
          <div className="h-3 flex-1 animate-pulse rounded bg-[var(--m-raised)]" style={{ maxWidth: `${60 + ((i * 17) % 35)}%` }} />
        </div>
      ))}
    </div>
  )
}

export function PageHeader({
  title,
  meta,
  children,
}: {
  title: string
  meta?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-[var(--m-border)] px-4">
      <h1 className="text-[13px] font-medium text-[var(--m-text)]">{title}</h1>
      {meta && <span className="m-mono text-[11px] text-[var(--m-text-3)]">{meta}</span>}
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </header>
  )
}
