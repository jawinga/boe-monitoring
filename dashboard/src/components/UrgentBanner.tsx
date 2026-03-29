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
    <div className="space-y-3">
      {overdueItems.length > 0 && (
        <div
          className="rounded-xl p-4"
          style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}
        >
          <div className="mb-3 flex items-center gap-2">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: '#ef4444' }}
            >
              {overdueItems.length}
            </span>
            <h3 className="text-sm font-semibold" style={{ color: '#991b1b' }}>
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
        <div
          className="rounded-xl p-4"
          style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a' }}
        >
          <div className="mb-3 flex items-center gap-2">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: '#f59e0b' }}
            >
              {dueThisWeekItems.length}
            </span>
            <h3 className="text-sm font-semibold" style={{ color: '#92400e' }}>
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
  const deadlineColor = variant === 'overdue' ? '#dc2626' : '#d97706'

  return (
    <div
      className="flex items-center gap-3 rounded-lg px-3 py-2"
      style={{ backgroundColor: 'rgba(255,255,255,0.65)' }}
    >
      <PriorityBadge priority={match.priority} />
      <span className="text-sm font-medium" style={{ color: '#1a1a1a' }}>{match.clientName}</span>
      <span className="hidden sm:inline" style={{ color: '#e5e5e5' }}>·</span>
      <span className="hidden flex-1 truncate text-sm sm:inline" style={{ color: '#6b7280' }}>
        {match.requiredAction}
      </span>
      <span className="ml-auto whitespace-nowrap text-xs font-semibold" style={{ color: deadlineColor }}>
        {match.deadline && formatDeadline(match.deadline)}
        {daysLeft !== undefined && daysLeft >= 0 && (
          <span className="ml-1 font-normal" style={{ color: '#9ca3af' }}>
            {daysLeft === 0 ? '(hoy)' : `(${daysLeft}d)`}
          </span>
        )}
      </span>
    </div>
  )
}
