import { workloadLabel, urgencyOf, type ClientWorkload } from '@/lib/portal'

const URGENCY_STYLES = {
  vencida: 'border-accent-danger bg-accent-danger text-bg-elevated',
  'esta-semana': 'border-accent-warning bg-accent-warning-bg text-accent-warning',
  normal: 'border-border-heavy bg-bg-elevated text-text-primary',
  ninguna: 'border-border-light bg-transparent text-text-muted',
} as const

/** "2 acciones · vence 18 dic" — plus "(1 vencida)" when something is overdue. */
export default function WorkloadChip({ workload }: { workload: ClientWorkload }) {
  const urgency = urgencyOf(workload)
  return (
    <span
      className={`inline-flex items-center border px-2 py-1 font-mono text-[11px] font-bold tracking-wide ${URGENCY_STYLES[urgency]}`}
    >
      {workloadLabel(workload)}
    </span>
  )
}
