import { STATUS_LABELS, STATUS_STYLES, type MatchStatus } from '@/lib/portal'

export default function StatusBadge({ status }: { status: MatchStatus }) {
  return (
    <span
      className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}
