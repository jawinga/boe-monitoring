import type { ReactNode } from 'react'
import s from './ui.module.css'
import { cx, type Tone } from './cx'

export type CheckState = 'cumple' | 'no_cumple' | 'desconocido'

const META: Record<CheckState, { icon: string; label: string; tone: Tone }> = {
  cumple: { icon: '✔', label: 'Cumple', tone: 'success' },
  no_cumple: { icon: '✖', label: 'No cumple', tone: 'accent' },
  desconocido: { icon: '?', label: 'Por verificar', tone: 'warning' },
}

export interface ChecklistRowProps {
  state: CheckState
  label: ReactNode
  /** Where the fact comes from: "BDNS", "Bases", "Perfil del cliente". */
  source?: string
  /** What the client's profile says ("Barcelona (Cataluña)"). */
  clientValue?: string | null
  /** Literal quote from the source; shown behind a disclosure. */
  quote?: string | null
  quoteLabel?: string
  /** Slot for a remedy, e.g. a link "Añadir dato del cliente". */
  action?: ReactNode
}

/** One requirement check: icon + TEXT status, source, client value, expandable quote. Use inside <ul role="list"> via <ChecklistRows>. */
export function ChecklistRow({ state, label, source, clientValue, quote, quoteLabel = 'Ver cita de las bases', action }: ChecklistRowProps) {
  const m = META[state]
  return (
    <li className={s.row}>
      <span className={cx(s.badge, s[`tone-${m.tone}`], s.mono)} style={{ marginTop: 2, textTransform: 'uppercase', fontSize: 11, fontWeight: 700 }}>
        <span className={s.pillIcon} aria-hidden="true">{m.icon}</span>
        {m.label}
      </span>
      <div className={s.rowMain}>
        <p className={s.rowLabel}>{label}</p>
        {(source || clientValue) && (
          <p className={s.rowMeta}>
            {source && <>Fuente: {source}</>}
            {source && clientValue && ' · '}
            {clientValue && <>Cliente: {clientValue}</>}
          </p>
        )}
        {quote && (
          <details>
            <summary className={s.summary}>{quoteLabel}</summary>
            <blockquote className={s.quote}>«{quote}»</blockquote>
          </details>
        )}
        {action && <div className={s.rowAction}>{action}</div>}
      </div>
    </li>
  )
}

export function ChecklistRows({ children, label }: { children: ReactNode; label?: string }) {
  return <ul role="list" aria-label={label} style={{ listStyle: 'none', margin: 0, padding: 0 }}>{children}</ul>
}
