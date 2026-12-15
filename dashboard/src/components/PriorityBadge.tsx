import type { Priority } from '@/lib/mock-data'

const STYLES: Record<Priority, string> = {
  alta:        'bg-accent-danger-bg text-accent-danger',
  media:       'bg-accent-warning-bg text-accent-warning',
  baja:        'bg-accent-success-bg text-accent-success',
  informativa: 'bg-bg-secondary text-text-muted',
}

const LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-bold ${STYLES[priority]}`}
      role="status"
      aria-label={`Prioridad: ${priority}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {LABELS[priority]}
    </span>
  )
}
