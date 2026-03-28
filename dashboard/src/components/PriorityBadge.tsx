import type { Priority } from '@/lib/mock-data'

const CLASSES: Record<Priority, string> = {
  alta:        'bg-amber-100 text-amber-700 border border-amber-300',
  media:       'bg-indigo-100 text-indigo-700 border border-indigo-300',
  baja:        'bg-green-100 text-green-700 border border-green-300',
  informativa: 'bg-slate-100 text-slate-600 border border-slate-300',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${CLASSES[priority]}`}
      role="status"
      aria-label={`Prioridad: ${priority}`}
    >
      {priority}
    </span>
  )
}
