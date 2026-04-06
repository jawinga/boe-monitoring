import type { Priority } from '@/lib/mock-data'

const STYLES: Record<Priority, string> = {
  alta:        'border-text-primary bg-text-primary text-bg-primary',
  media:       'border-text-primary bg-bg-primary text-text-primary',
  baja:        'border-border-heavy border-dashed bg-bg-primary text-text-secondary',
  informativa: 'border-transparent bg-transparent text-text-muted',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  const customClass = STYLES[priority]
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-widest border ${customClass}`}
      role="status"
      aria-label={`Prioridad: ${priority}`}
    >
      {priority}
    </span>
  )
}
