import Link from 'next/link'
import type { ClientWorkload } from '@/lib/portal'
import { urgencyOf } from '@/lib/portal'
import WorkloadChip from './WorkloadChip'
import PriorityBadge from './PriorityBadge'

/** One client in the morning briefing. The whole card opens that client's sheet. */
export default function ClientBriefCard({ workload }: { workload: ClientWorkload }) {
  const urgency = urgencyOf(workload)
  const top = workload.open[0]
  const border = urgency === 'vencida' ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(128,0,32,1)]' : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'

  return (
    <Link
      href={`/clients?cif=${encodeURIComponent(workload.cif)}`}
      className={`flex flex-col gap-3 border-[2px] bg-bg-elevated p-5 transition-transform hover:-translate-y-1 ${border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-serif text-2xl font-bold leading-tight">{workload.name}</h3>
        {top && <PriorityBadge priority={top.priority} />}
      </div>
      <WorkloadChip workload={workload} />
      {top && (
        <p className="line-clamp-2 font-sans text-sm leading-relaxed text-text-secondary">
          <span className="font-bold text-text-primary">{top.regulatoryTitle}: </span>
          {top.requiredAction}
        </p>
      )}
      <span className="mt-auto font-mono text-[10px] font-bold uppercase tracking-widest">Ver ficha del cliente →</span>
    </Link>
  )
}
