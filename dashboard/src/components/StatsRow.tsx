import type { DashboardStats } from '@/lib/mock-data'

interface StatCard {
  label: string
  value: number
  trend: string
  icon: string
  accentColor: string
}

function buildCards(stats: DashboardStats): StatCard[] {
  return [
    {
      label: 'Items BOE hoy',
      value: stats.boeItemsToday,
      trend: '↑ 3 vs ayer',
      icon: '📋',
      accentColor: 'text-[#4a35c4]',
    },
    {
      label: 'Coincidencias activas',
      value: stats.activeMatches,
      trend: '↑ 5 nuevas hoy',
      icon: '🔗',
      accentColor: 'text-[#4a35c4]',
    },
    {
      label: 'Acciones pendientes',
      value: stats.pendingActions,
      trend: `${stats.overdueCount} vencidas`,
      icon: '⚡',
      accentColor: stats.overdueCount > 0 ? 'text-red-600' : 'text-amber-500',
    },
    {
      label: 'Vencen esta semana',
      value: stats.dueThisWeek,
      trend: 'Requieren acción inmediata',
      icon: '⏰',
      accentColor: stats.dueThisWeek > 0 ? 'text-amber-500' : 'text-green-600',
    },
  ]
}

export default function StatsRow({ stats }: { stats: DashboardStats }) {
  const cards = buildCards(stats)

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </p>
            <span className="text-lg">{card.icon}</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{card.value}</p>
          <p className={`mt-1 text-xs font-medium ${card.accentColor}`}>{card.trend}</p>
        </div>
      ))}
    </div>
  )
}
