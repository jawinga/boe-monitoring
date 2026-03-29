import type { DashboardStats } from '@/lib/mock-data'

// Inline SVG icons — Lucide/Heroicons style, 20×20 viewport
function IconDocument() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  )
}

function IconLink() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}

function IconBolt() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}

function IconClock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

interface StatCardData {
  label: string
  value: number
  trend: string
  icon: React.ReactNode
  iconBg: string
  iconColor: string
  trendColor: string
}

function buildCards(stats: DashboardStats): StatCardData[] {
  return [
    {
      label: 'Items BOE hoy',
      value: stats.boeItemsToday,
      trend: '+3 vs ayer',
      icon: <IconDocument />,
      iconBg: '#dbeafe',
      iconColor: '#1E40AF',
      trendColor: '#1E40AF',
    },
    {
      label: 'Coincidencias activas',
      value: stats.activeMatches,
      trend: '+5 nuevas hoy',
      icon: <IconLink />,
      iconBg: '#ede9fe',
      iconColor: '#8b5cf6',
      trendColor: '#8b5cf6',
    },
    {
      label: 'Acciones pendientes',
      value: stats.pendingActions,
      trend: stats.overdueCount > 0 ? `${stats.overdueCount} vencidas` : 'Sin vencidas',
      icon: <IconBolt />,
      iconBg: stats.overdueCount > 0 ? '#fee2e2' : '#fef3c7',
      iconColor: stats.overdueCount > 0 ? '#ef4444' : '#f59e0b',
      trendColor: stats.overdueCount > 0 ? '#ef4444' : '#f59e0b',
    },
    {
      label: 'Vencen esta semana',
      value: stats.dueThisWeek,
      trend: stats.dueThisWeek > 0 ? 'Acción inmediata' : 'Todo al día',
      icon: <IconClock />,
      iconBg: stats.dueThisWeek > 0 ? '#fef3c7' : '#d1fae5',
      iconColor: stats.dueThisWeek > 0 ? '#f59e0b' : '#10b981',
      trendColor: stats.dueThisWeek > 0 ? '#f59e0b' : '#10b981',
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
          className="rounded-xl p-6 transition-shadow duration-200 hover:shadow-md"
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e5e5e5',
            boxShadow: '0 1px 3px 0 rgba(0,0,0,0.08)',
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>
              {card.label}
            </p>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: card.iconBg, color: card.iconColor }}
            >
              {card.icon}
            </div>
          </div>
          <p className="text-3xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            {card.value}
          </p>
          <p className="mt-1.5 text-xs font-medium" style={{ color: card.trendColor }}>
            {card.trend}
          </p>
        </div>
      ))}
    </div>
  )
}
