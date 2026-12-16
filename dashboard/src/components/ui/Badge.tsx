import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import s from './ui.module.css'
import { cx, type Tone } from './cx'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone
  /** Mono font: for dates, codes, CIF, tags. */
  mono?: boolean
  children: ReactNode
}

/** Static label. Colour is never the only signal: always carry words. */
export function Badge({ tone = 'neutral', mono, className, children, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={cx(s.badge, s[`tone-${tone}`], mono && s.mono, className)}>
      {children}
    </span>
  )
}

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Toggle state; renders aria-pressed. Omit for a plain suggestion chip. */
  pressed?: boolean
  mono?: boolean
  children: ReactNode
}

/** Interactive chip (filter toggle or suggestion). */
export function Chip({ pressed, mono, className, type = 'button', children, ...rest }: ChipProps) {
  return (
    <button {...rest} type={type} aria-pressed={pressed} className={cx(s.chip, mono && s.mono, className)}>
      {children}
    </button>
  )
}

export type Status = 'pendiente' | 'en_curso' | 'completada' | 'descartada'

const STATUS_META: Record<Status, { label: string; icon: string; tone: Tone }> = {
  pendiente: { label: 'Pendiente', icon: '○', tone: 'neutral' },
  en_curso: { label: 'En curso', icon: '◐', tone: 'info' },
  completada: { label: 'Completada', icon: '✔', tone: 'success' },
  descartada: { label: 'Descartada', icon: '✖', tone: 'neutral' },
}

/** Workflow status with icon AND text. Red is reserved for deadlines, so no status uses it. */
export function StatusPill({ status, label, className }: { status: Status; label?: string; className?: string }) {
  const m = STATUS_META[status]
  return (
    <span className={cx(s.badge, s[`tone-${m.tone}`], className)}>
      <span className={s.pillIcon} aria-hidden="true">{m.icon}</span>
      {label ?? m.label}
    </span>
  )
}
