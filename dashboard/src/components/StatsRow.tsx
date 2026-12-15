import type { DashboardStats } from '@/lib/mock-data'

const TZ = 'Europe/Madrid'

function formatLastSync(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const dayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ })
  const time = date.toLocaleTimeString('es-ES', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  if (dayKey(date) === dayKey(new Date())) return `Actualizado hoy a las ${time}`
  const day = date.toLocaleDateString('es-ES', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' })
  return `Actualizado el ${day} a las ${time}`
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

/** Four bold colour blocks. Only real numbers from fetchStats — no invented trends. */
export default function StatsRow({ stats }: { stats: DashboardStats }) {
  const lastSync = formatLastSync(stats.lastSyncAt)
  const cards = [
    {
      value: stats.boeItemsToday,
      label: stats.boeItemsToday === 1 ? 'disposición publicada hoy' : 'disposiciones publicadas hoy',
      note: null as string | null,
      tone: 'bg-butter text-text-primary',
    },
    {
      value: stats.activeMatches,
      label: stats.activeMatches === 1 ? 'acción activa' : 'acciones activas',
      note: null,
      tone: 'bg-sage text-text-primary',
    },
    {
      value: stats.pendingActions,
      label: stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes',
      note: stats.overdueCount > 0 ? plural(stats.overdueCount, 'vencida', 'vencidas') : 'Ninguna vencida',
      tone: 'bg-peach text-text-primary',
    },
    {
      value: stats.dueThisWeek,
      label: stats.dueThisWeek === 1 ? 'vence esta semana' : 'vencen esta semana',
      note: null,
      tone: 'bg-bg-dark text-text-inverse',
    },
  ]

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className={`flex min-h-[190px] flex-col justify-between rounded-[2rem] p-6 ${card.tone}`}>
            <p className="font-display text-7xl font-extrabold leading-none tracking-tighter">{card.value}</p>
            <div>
              <p className="mt-6 text-base font-bold leading-tight">{card.label}</p>
              {card.note && (
                <p className={`mt-2 inline-block rounded-full px-3 py-0.5 text-xs font-bold ${stats.overdueCount > 0 ? 'bg-terracotta text-white' : 'bg-bg-elevated/70'}`}>
                  {card.note}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      {lastSync && <p className="mt-4 text-sm text-text-secondary">{lastSync}</p>}
    </div>
  )
}
