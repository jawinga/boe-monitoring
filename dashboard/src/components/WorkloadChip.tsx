import { workloadLabel, urgencyOf, type ClientWorkload } from '@/lib/portal'

const URGENCY_STYLES = {
  vencida: 'bg-accent-danger-bg text-accent-danger',
  'esta-semana': 'bg-accent-warning-bg text-accent-warning',
  normal: 'bg-brand-soft text-brand-deep',
  ninguna: 'bg-bg-secondary text-text-muted',
} as const

/** "2 acciones · vence 18 dic" — plus "(1 vencida)" when something is overdue. */
export default function WorkloadChip({ workload }: { workload: ClientWorkload }) {
  const urgency = urgencyOf(workload)
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${URGENCY_STYLES[urgency]}`}
    >
      {workloadLabel(workload)}
    </span>
  )
}
