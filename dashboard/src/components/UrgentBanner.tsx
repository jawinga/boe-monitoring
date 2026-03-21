import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const TODAY = new Date('2026-03-21')

function endOfWeek(): Date {
  const d = new Date(TODAY)
  const dayOfWeek = d.getDay()
  // Sunday = end of week
  d.setDate(d.getDate() + (7 - dayOfWeek))
  d.setHours(23, 59, 59, 999)
  return d
}

function formatDeadline(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
}

function daysUntil(iso: string): number {
  const d = new Date(iso)
  const diff = d.getTime() - TODAY.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

interface UrgentItem {
  match: ClientMatch
  isOverdue: boolean
  daysLeft: number
}

export default function UrgentBanner({ matches }: { matches: ClientMatch[] }) {
  const weekEnd = endOfWeek()

  const urgentItems: UrgentItem[] = matches
    .filter((m) => m.deadline && m.status !== 'completada' && m.status !== 'descartada')
    .map((m) => {
      const deadlineDate = new Date(m.deadline!)
      const isOverdue = deadlineDate < TODAY
      const isDueThisWeek = !isOverdue && deadlineDate <= weekEnd
      return { match: m, isOverdue, isDueThisWeek, daysLeft: daysUntil(m.deadline!) }
    })
    .filter((item) => item.isOverdue || item.isDueThisWeek)
    .sort((a, b) => a.daysLeft - b.daysLeft)

  if (urgentItems.length === 0) return null

  const overdueItems = urgentItems.filter((i) => i.isOverdue)
  const dueThisWeekItems = urgentItems.filter((i) => !i.isOverdue)

  return (
    <div className="space-y-3">
      {overdueItems.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
              {overdueItems.length}
            </span>
            <h3 className="text-sm font-bold text-red-800">
              {overdueItems.length === 1 ? 'Acción vencida' : 'Acciones vencidas'}
            </h3>
          </div>
          <div className="space-y-2">
            {overdueItems.map(({ match }) => (
              <UrgentItemRow key={match.id} match={match} variant="overdue" />
            ))}
          </div>
        </div>
      )}

      {dueThisWeekItems.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
              {dueThisWeekItems.length}
            </span>
            <h3 className="text-sm font-bold text-amber-800">
              {dueThisWeekItems.length === 1 ? 'Vence esta semana' : 'Vencen esta semana'}
            </h3>
          </div>
          <div className="space-y-2">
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
  const bgClass = variant === 'overdue' ? 'bg-white/60' : 'bg-white/60'
  const deadlineClass = variant === 'overdue' ? 'text-red-700 font-bold' : 'text-amber-700 font-semibold'

  return (
    <div className={`flex items-center gap-3 rounded-lg ${bgClass} px-3 py-2`}>
      <PriorityBadge priority={match.priority} />
      <span className="font-medium text-slate-900 text-sm">{match.clientName}</span>
      <span className="hidden text-slate-400 sm:inline">·</span>
      <span className="hidden flex-1 truncate text-sm text-slate-600 sm:inline">{match.requiredAction}</span>
      <span className={`ml-auto whitespace-nowrap text-xs ${deadlineClass}`}>
        {match.deadline && formatDeadline(match.deadline)}
        {daysLeft !== undefined && daysLeft > 0 && (
          <span className="ml-1 text-slate-400">({daysLeft}d)</span>
        )}
      </span>
    </div>
  )
}
