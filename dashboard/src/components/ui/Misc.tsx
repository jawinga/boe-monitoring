import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import s from './ui.module.css'
import { cx, type Tone } from './cx'

export function Kbd({ className, children, ...rest }: HTMLAttributes<HTMLElement>) {
  return <kbd {...rest} className={cx(s.kbd, className)}>{children}</kbd>
}

export function EmptyState({ title, children, icon = '§', action, className }: {
  title: string
  children?: ReactNode
  icon?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cx(s.empty, className)}>
      <span className={s.emptyIcon} aria-hidden="true">{icon}</span>
      <p className={s.emptyTitle}>{title}</p>
      {children && <p className={s.emptyText}>{children}</p>}
      {action && <div className={s.emptyAction}>{action}</div>}
    </div>
  )
}

/** Placeholder block. Decorative: pair with a text status (`role="status"`) for loading. */
export function Skeleton({ width, height, className, style }: { width?: number | string; height?: number | string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={cx(s.skeleton, className)} style={{ width, height, ...style }} />
}

export function PageHeader({ kicker, title, description, actions, level = 1 }: {
  kicker?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  level?: 1 | 2
}) {
  const H = `h${level}` as 'h1' | 'h2'
  return (
    <header className={s.pageHeader}>
      <div style={{ minWidth: 0 }}>
        {kicker && <p className={s.pageKicker}>{kicker}</p>}
        <H className={s.pageTitle}>{title}</H>
        {description && <p className={s.pageDesc}>{description}</p>}
      </div>
      {actions && <div className={s.pageActions}>{actions}</div>}
    </header>
  )
}

export function Stat({ value, label, hint, tone = 'neutral', className }: {
  value: ReactNode
  label: ReactNode
  hint?: ReactNode
  /** 'accent' only for deadline/urgency counts, 'success' for done. */
  tone?: Extract<Tone, 'neutral' | 'accent' | 'success'>
  className?: string
}) {
  return (
    <div className={cx(s.stat, s[`t-${tone}`], className)}>
      <span className={s.statValue}>{value}</span>
      <span className={s.statLabel}>{label}</span>
      {hint && <span className={s.statHint}>{hint}</span>}
    </div>
  )
}

/** The sello: red for approval/urgent stamps, green for done. Keep the words short ("Aprobado"). */
export function Stamp({ children, tone = 'accent', flat, pop, className }: {
  children: ReactNode
  tone?: 'accent' | 'success' | 'neutral'
  /** No rotation. */
  flat?: boolean
  /** Animate in once. */
  pop?: boolean
  className?: string
}) {
  return <span className={cx(s.stamp, s[`t-${tone}`], flat && s.flat, pop && s.pop, className)}>{children}</span>
}
