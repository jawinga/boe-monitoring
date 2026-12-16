import type { DashboardStats } from '@/lib/mock-data'
import { Stat } from '@/components/ui'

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

export default function StatsRow({ stats }: { stats: DashboardStats }) {
  const lastSync = formatLastSync(stats.lastSyncAt)
  const cards: {
    label: string
    value: number
    hint?: string
    urgent?: boolean
  }[] = [
    { label: 'Disposiciones del día', value: stats.boeItemsToday },
    { label: 'Coincidencias activas', value: stats.activeMatches },
    {
      label: 'Acciones pendientes',
      value: stats.pendingActions,
      hint: stats.overdueCount > 0 ? `${stats.overdueCount} con plazo vencido` : 'Ninguna con plazo vencido',
      urgent: stats.overdueCount > 0,
    },
    {
      label: 'Vencen esta semana',
      value: stats.dueThisWeek,
      hint: stats.dueThisWeek > 0 ? 'Revisa los plazos' : 'Nada por vencer',
      urgent: stats.dueThisWeek > 0,
    },
  ]

  return (
    <div>
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-rule bg-surface p-4 shadow-soft"
          >
            <Stat
              value={card.value}
              label={card.label}
              hint={card.hint}
              tone={card.urgent ? 'accent' : 'neutral'}
            />
          </div>
        ))}
      </dl>
      {lastSync && <p className="mt-3 font-mono text-xs text-muted">{lastSync}</p>}
    </div>
  )
}
