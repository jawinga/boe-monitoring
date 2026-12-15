import { STATUS_LABELS, STATUS_STYLES, type MatchStatus } from '@/lib/portal'

export default function StatusBadge({ status }: { status: MatchStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-bold ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}
