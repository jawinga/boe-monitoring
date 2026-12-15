import type { ReactNode } from 'react'

export type Status = 'pendiente' | 'en_curso' | 'completada' | 'descartada'
export type Priority = 'alta' | 'media' | 'baja' | 'informativa'

export const STATUS_LABEL: Record<Status, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function isOpen(status: Status): boolean {
  return status !== 'completada' && status !== 'descartada'
}

export function formatDate(iso: string | null): string {
  if (!iso) return 'Sin fecha'
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  }).replace('.', '')
}

export function formatLongDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** Whole days from today to `iso` (negative when past). */
export function daysUntil(iso: string): number {
  const a = new Date(`${todayIso()}T12:00:00`).getTime()
  const b = new Date(`${iso.slice(0, 10)}T12:00:00`).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function deadlineLabel(iso: string | null, status?: Status): { text: string; overdue: boolean } {
  if (!iso) return { text: 'Sin plazo', overdue: false }
  const d = daysUntil(iso)
  const closed = status ? !isOpen(status) : false
  if (d < 0 && !closed) return { text: `Venció el ${formatDate(iso)}`, overdue: true }
  if (d === 0 && !closed) return { text: 'Vence hoy', overdue: false }
  if (d === 1 && !closed) return { text: 'Vence mañana', overdue: false }
  return { text: `Vence el ${formatDate(iso)}`, overdue: false }
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`rounded-2xl border border-ve-line bg-white shadow-[0_1px_2px_rgba(26,31,54,0.04)] ${className}`}>
      {children}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-ve-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function PriorityPill({ priority }: { priority: Priority }) {
  const tone =
    priority === 'alta'
      ? 'bg-ve-accent text-white'
      : priority === 'media'
        ? 'bg-ve-accent-soft text-ve-accent-strong'
        : 'bg-ve-soft text-ve-muted'
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {PRIORITY_LABEL[priority]}
    </span>
  )
}

export function StatusPill({ status }: { status: Status }) {
  const dot =
    status === 'pendiente'
      ? 'bg-ve-muted'
      : status === 'en_curso'
        ? 'bg-ve-accent'
        : status === 'completada'
          ? 'bg-ve-ink'
          : 'bg-ve-line'
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ve-line bg-white px-2.5 py-0.5 text-xs font-medium text-ve-body">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function Button({
  children,
  variant = 'secondary',
  className = '',
  ...rest
}: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    primary: 'bg-ve-accent text-white hover:bg-ve-accent-strong shadow-sm',
    secondary: 'border border-ve-line bg-white text-ve-ink hover:bg-ve-soft',
    ghost: 'text-ve-body hover:bg-ve-soft',
    danger: 'border border-ve-line bg-white text-ve-danger hover:bg-ve-danger-soft',
  }[variant]
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  )
}

export function LinkButtonClass(variant: 'primary' | 'secondary' = 'secondary'): string {
  return `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
    variant === 'primary'
      ? 'bg-ve-accent text-white hover:bg-ve-accent-strong shadow-sm'
      : 'border border-ve-line bg-white text-ve-ink hover:bg-ve-soft'
  }`
}

/** Error state — always distinct from an empty result. */
export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-ve-line bg-ve-danger-soft px-6 py-8 text-center"
    >
      <p className="text-base font-semibold text-ve-danger">{message}</p>
      <p className="mt-1 text-sm text-ve-body">
        Esto no significa que no haya resultados: los datos no se han podido cargar.
      </p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-ve-line bg-ve-soft/50 px-6 py-12 text-center">
      <p className="text-base font-semibold text-ve-ink">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-md text-sm text-ve-muted">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-ve-soft" />
      ))}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  label: string
}) {
  return (
    <label className="relative block w-full sm:max-w-sm">
      <span className="sr-only">{label}</span>
      <svg
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ve-muted"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <circle cx="9" cy="9" r="6" />
        <path d="m14 14 4 4" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-ve-line bg-white py-2 pl-9 pr-3 text-sm text-ve-ink placeholder:text-ve-muted focus:border-ve-accent focus:outline-none focus:ring-2 focus:ring-ve-accent/20"
      />
    </label>
  )
}

/** Segmented tabs with counts — the same control on every page. */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; count?: number }[]
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 rounded-xl bg-ve-soft p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(o.value)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active ? 'bg-white text-ve-ink shadow-sm' : 'text-ve-muted hover:text-ve-ink'
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`num ml-1.5 text-xs ${active ? 'text-ve-accent-strong' : 'text-ve-muted'}`}>
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
