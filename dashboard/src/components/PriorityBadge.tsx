import type { Priority } from '@/lib/mock-data'

const STYLES: Record<Priority, { bg: string; text: string; border: string }> = {
  alta:        { bg: '#fef3c7', text: '#92400e', border: '#fde68a' },
  media:       { bg: '#dbeafe', text: '#1e40af', border: '#bfdbfe' },
  baja:        { bg: '#d1fae5', text: '#065f46', border: '#a7f3d0' },
  informativa: { bg: '#f5f5f4', text: '#6b7280', border: '#e5e5e5' },
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  const s = STYLES[priority]
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: s.bg, color: s.text, border: `1px solid ${s.border}` }}
      role="status"
      aria-label={`Prioridad: ${priority}`}
    >
      {priority}
    </span>
  )
}
