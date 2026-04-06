import type { DashboardStats } from '@/lib/mock-data'

export default function StatsRow({ stats }: { stats: DashboardStats }) {
  const cards = [
    {
      label: 'REG. DIARIO',
      value: stats.boeItemsToday,
      trend: '+3 VS AYER',
    },
    {
      label: 'VÍNCULOS',
      value: stats.activeMatches,
      trend: '+5 NUEVOS',
    },
    {
      label: 'TRÁMITE',
      value: stats.pendingActions,
      trend: stats.overdueCount > 0 ? `${stats.overdueCount} RETRASADOS` : 'AL CORRIENTE',
      isWarning: stats.overdueCount > 0
    },
    {
      label: 'VENCIMIENTO',
      value: stats.dueThisWeek,
      trend: stats.dueThisWeek > 0 ? 'CRÍTICO SEMANAL' : 'TODO AL DÍA',
      isWarning: stats.dueThisWeek > 0
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-px bg-border-heavy border-2 border-border-heavy lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`bg-bg-elevated p-6 flex flex-col justify-between transition-colors hover:bg-bg-secondary ${card.isWarning ? 'border-b-4 border-b-accent-danger' : ''}`}
        >
          <div className="mb-8">
            <p className="font-mono text-[10px] uppercase font-bold tracking-widest text-text-secondary">
              {card.label}
            </p>
          </div>
          <div>
            <p className={`font-serif text-6xl font-bold tracking-tighter leading-none mb-4 ${card.isWarning ? 'text-accent-danger' : 'text-text-primary'}`}>
              {card.value}
            </p>
            <p className={`font-mono text-[9px] uppercase font-bold tracking-widest inline-block border px-1.5 py-0.5 ${card.isWarning ? 'bg-accent-danger-bg text-accent-danger border-accent-danger' : 'text-text-secondary border-border-light'}`}>
              {card.trend}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
