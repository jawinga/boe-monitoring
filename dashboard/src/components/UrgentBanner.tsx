import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import { Badge, Card } from '@/components/ui'
import { PriorityTag } from './TeamActions'

function getToday(): Date {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now
}

function endOfWeek(today: Date): Date {
  const d = new Date(today)
  const dayOfWeek = d.getDay()
  d.setDate(d.getDate() + (7 - dayOfWeek))
  d.setHours(23, 59, 59, 999)
  return d
}

function formatDeadline(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
}

function daysUntil(iso: string, today: Date): number {
  const d = new Date(iso)
  d.setHours(0, 0, 0, 0)
  return Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

interface UrgentItem {
  match: ClientMatch
  isOverdue: boolean
  daysLeft: number
}

export default function UrgentBanner({ matches }: { matches: ClientMatch[] }) {
  const today = getToday()
  const weekEnd = endOfWeek(today)

  const urgentItems: UrgentItem[] = matches
    .filter((m) => m.deadline && m.status !== 'completada' && m.status !== 'descartada')
    .map((m) => {
      const deadlineDate = new Date(m.deadline!)
      deadlineDate.setHours(0, 0, 0, 0)
      const isOverdue = deadlineDate < today
      const isDueThisWeek = !isOverdue && deadlineDate <= weekEnd
      return { match: m, isOverdue, isDueThisWeek, daysLeft: daysUntil(m.deadline!, today) }
    })
    .filter((item) => item.isOverdue || item.isDueThisWeek)
    .sort((a, b) => a.daysLeft - b.daysLeft)

  if (urgentItems.length === 0) return null

  const overdueItems = urgentItems.filter((i) => i.isOverdue)
  const dueThisWeekItems = urgentItems.filter((i) => !i.isOverdue)

  return (
    <div className="flex flex-col gap-4">
      {overdueItems.length > 0 && (
        <Card
          tone="accent"
          headingLevel={2}
          title={overdueItems.length === 1 ? 'Acción vencida' : 'Acciones vencidas'}
          headerAside={<Badge tone="accent" mono>{overdueItems.length}</Badge>}
          flush
        >
          <ul className="m-0 list-none p-0">
            {overdueItems.map(({ match }) => (
              <UrgentItemRow key={match.id} match={match} overdue />
            ))}
          </ul>
        </Card>
      )}

      {dueThisWeekItems.length > 0 && (
        <Card
          tone="accent"
          headingLevel={2}
          title={dueThisWeekItems.length === 1 ? 'Vence esta semana' : 'Vencen esta semana'}
          headerAside={<Badge tone="accent" mono>{dueThisWeekItems.length}</Badge>}
          flush
        >
          <ul className="m-0 list-none p-0">
            {dueThisWeekItems.map(({ match, daysLeft }) => (
              <UrgentItemRow key={match.id} match={match} daysLeft={daysLeft} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function UrgentItemRow({
  match,
  overdue,
  daysLeft,
}: {
  match: ClientMatch
  overdue?: boolean
  daysLeft?: number
}) {
  return (
    <li className="border-t border-rule first:border-t-0">
      <Link
        href={`/matches?match=${encodeURIComponent(match.id)}`}
        className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <PriorityTag priority={match.priority} />
          <span className="min-w-0 text-base font-medium text-ink">{match.clientName}</span>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-end">
          <span className="min-w-0 truncate text-sm text-ink-2 sm:max-w-[320px]">{match.requiredAction}</span>
          <span className="shrink-0 whitespace-nowrap font-mono text-xs font-semibold text-accent">
            {overdue && 'Vencida · '}
            {match.deadline && formatDeadline(match.deadline)}
            {daysLeft !== undefined && daysLeft >= 0 && (
              <> · {daysLeft === 0 ? 'hoy' : `${daysLeft} d`}</>
            )}
          </span>
        </div>
      </Link>
    </li>
  )
}
