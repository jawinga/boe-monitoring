import type { Priority } from '@/lib/mock-data'

// Linear-style: a coloured dot plus a quiet mono label, no filled pill.
const DOT: Record<Priority, string> = {
  alta:        'bg-accent-danger',
  media:       'bg-accent-warning',
  baja:        'bg-text-muted',
  informativa: 'border border-text-muted bg-transparent',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono text-[10px] text-text-secondary"
      role="status"
      aria-label={`Prioridad: ${priority}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[priority]}`} aria-hidden />
      {priority}
    </span>
  )
}
