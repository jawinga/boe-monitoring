import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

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
    <div className="space-y-4">
      {overdueItems.length > 0 && (
        <div className="border-[2px] border-accent-danger bg-accent-danger-bg p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-accent-danger"></div>
          <div className="mb-4 flex items-center gap-3 pl-2">
            <span className="font-mono text-xs font-bold text-accent-danger border border-accent-danger px-2 py-0.5">
              {overdueItems.length}
            </span>
            <h3 className="font-serif text-xl font-bold text-accent-danger tracking-tight uppercase">
              {overdueItems.length === 1 ? 'Acción vencida' : 'Acciones vencidas'}
            </h3>
          </div>
          <div className="flex flex-col gap-px bg-border-light border-y border-border-light">
            {overdueItems.map(({ match }) => (
              <UrgentItemRow key={match.id} match={match} variant="overdue" />
            ))}
          </div>
        </div>
      )}

      {dueThisWeekItems.length > 0 && (
        <div className="border-[2px] border-accent-warning bg-accent-warning-bg p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-accent-warning"></div>
          <div className="mb-4 flex items-center gap-3 pl-2">
            <span className="font-mono text-xs font-bold text-accent-warning border border-accent-warning px-2 py-0.5">
              {dueThisWeekItems.length}
            </span>
            <h3 className="font-serif text-xl font-bold text-accent-warning tracking-tight uppercase">
              {dueThisWeekItems.length === 1 ? 'Vence esta semana' : 'Vencen esta semana'}
            </h3>
          </div>
          <div className="flex flex-col gap-px bg-border-light border-y border-border-light">
            {dueThisWeekItems.map(({ match, daysLeft }) => (
              <UrgentItemRow key={match.id} match={match} variant="warning" daysLeft={daysLeft} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function UrgentItemRow({
  match,
  variant,
  daysLeft,
}: {
  match: ClientMatch
  variant: 'overdue' | 'warning'
  daysLeft?: number
}) {
  const isOverdue = variant === 'overdue'
  
  return (
    <Link
      href={`/matches?open=${encodeURIComponent(match.id)}`}
      aria-label={`Abrir la acción de ${match.clientName}`}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-bg-elevated px-4 py-3 hover:bg-bg-secondary focus-visible:outline-2 focus-visible:outline-text-primary transition-colors"
    >
      <div className="flex items-center gap-4">
        <PriorityBadge priority={match.priority} />
        <span className="font-serif font-bold text-text-primary text-xl leading-none pt-1">{match.clientName}</span>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
        <span className="text-sm font-sans text-text-secondary truncate max-w-[200px] md:max-w-[400px]">
          {match.requiredAction}
        </span>
        <span className={`font-mono whitespace-nowrap text-xs uppercase ml-auto sm:ml-4 border px-2 py-1 ${isOverdue ? 'text-accent-danger font-bold border-accent-danger bg-accent-danger-bg' : 'text-text-primary border-border-heavy'}`}>
          {match.deadline && formatDeadline(match.deadline)}
          {daysLeft !== undefined && daysLeft >= 0 && (
            <span className="ml-2 font-normal opacity-75 inline-block border-l border-current pl-2">
              {daysLeft === 0 ? 'hoy' : `en ${daysLeft} d`}
            </span>
          )}
        </span>
      </div>
    </Link>
  )
}
