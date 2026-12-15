import type { Priority } from '@/lib/mock-data'

const STYLES: Record<Priority, string> = {
  alta:        'bg-terracotta text-white',
  media:       'bg-ochre text-text-primary',
  baja:        'bg-sand text-text-primary',
  informativa: 'bg-sage text-text-primary',
}

const LABELS: Record<Priority, string> = {
  alta:        'Alta',
  media:       'Media',
  baja:        'Baja',
  informativa: 'Informativa',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${STYLES[priority]}`}
      role="status"
      aria-label={`Prioridad: ${LABELS[priority]}`}
    >
      {LABELS[priority]}
    </span>
  )
}
