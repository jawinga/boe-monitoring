import Link from 'next/link'
import type { ClientWorkload } from '@/lib/portal'
import { urgencyOf } from '@/lib/portal'
import WorkloadChip from './WorkloadChip'
import PriorityBadge from './PriorityBadge'
import ClientAvatar from './ClientAvatar'

/** One client in the morning briefing. The whole card opens that client's sheet. */
export default function ClientBriefCard({ workload }: { workload: ClientWorkload }) {
  const urgency = urgencyOf(workload)
  const top = workload.open[0]
  const ring = urgency === 'vencida' ? 'ring-2 ring-accent-danger/40' : ''

  return (
    <Link
      href={`/clients?cif=${encodeURIComponent(workload.cif)}`}
      className={`portal-card portal-card-accent portal-card-hover flex flex-col gap-5 p-7 ${ring}`}
    >
      <div className="flex items-center gap-4">
        <ClientAvatar name={workload.name} colorKey={workload.cif} size="lg" />
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold leading-tight line-clamp-2">{workload.name}</h3>
          <p className="text-sm text-text-muted">{workload.cif}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <WorkloadChip workload={workload} />
        {top && <PriorityBadge priority={top.priority} />}
      </div>
      {top && (
        <p className="line-clamp-3 text-[0.95rem] leading-relaxed text-text-secondary">
          <span className="font-bold text-text-primary">{top.regulatoryTitle}: </span>
          {top.requiredAction}
        </p>
      )}
      <span className="mt-auto text-sm font-bold text-brand">Ver ficha del cliente →</span>
    </Link>
  )
}
