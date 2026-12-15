import Link from 'next/link'
import type { DashboardStats } from '@/lib/mock-data'
import { countActions, countRegulations } from '@/lib/labels'

/** Only real counts: no trends or comparisons until they are computed from data. */
export default function StatsRow({ stats }: { stats: DashboardStats }) {
  const cards = [
    {
      label: 'Disposiciones de hoy',
      value: stats.boeItemsToday,
      note: countRegulations(stats.boeItemsToday),
      href: '/regulatory',
    },
    {
      label: 'Clientes afectados',
      value: stats.activeMatches,
      note: 'coincidencias con tu cartera',
      href: '/matches',
    },
    {
      label: 'Acciones abiertas',
      value: stats.pendingActions,
      note: stats.overdueCount > 0 ? `${stats.overdueCount} vencidas` : 'ninguna vencida',
      href: '/matches',
      isWarning: stats.overdueCount > 0,
    },
    {
      label: 'Vencen esta semana',
      value: stats.dueThisWeek,
      note: stats.dueThisWeek > 0 ? countActions(stats.dueThisWeek) : 'ninguna esta semana',
      href: '/matches',
      isWarning: stats.dueThisWeek > 0,
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-px bg-border-heavy border-2 border-border-heavy lg:grid-cols-4">
      {cards.map((card) => (
        <Link
          key={card.label}
          href={card.href}
          className={`bg-bg-elevated p-6 flex flex-col justify-between transition-colors hover:bg-bg-secondary ${card.isWarning ? 'border-b-4 border-b-accent-danger' : ''}`}
        >
          <p className="mb-8 font-mono text-[10px] uppercase font-bold tracking-widest text-text-secondary">
            {card.label}
          </p>
          <div>
            <p className={`font-serif text-6xl font-bold tracking-tighter leading-none mb-4 ${card.isWarning ? 'text-accent-danger' : 'text-text-primary'}`}>
              {card.value}
            </p>
            <p className={`font-mono text-[10px] uppercase font-bold tracking-widest inline-block border px-1.5 py-0.5 ${card.isWarning ? 'bg-accent-danger-bg text-accent-danger border-accent-danger' : 'text-text-secondary border-border-light'}`}>
              {card.note}
            </p>
          </div>
        </Link>
      ))}
    </div>
  )
}
