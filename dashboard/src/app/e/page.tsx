import Link from 'next/link'
import { getAuthUser } from '@/lib/auth'
import { boeUrl } from '@/lib/boe'
import { fetchStats, fetchMatches, fetchRegulatoryItems, fetchClients } from '@/lib/queries'
import type { ClientMatch, DashboardStats, RegulatoryItem } from '@/lib/mock-data'
import {
  Card,
  EmptyState,
  ErrorState,
  LinkButtonClass,
  PriorityPill,
  daysUntil,
  deadlineLabel,
  formatLongDate,
  isOpen,
  plural,
} from './_components/ui'

export const dynamic = 'force-dynamic'

function syncLabel(iso: string | null): string {
  if (!iso) return 'Sin registro de la última sincronización'
  const d = new Date(iso)
  const sameDay = d.toDateString() === new Date().toDateString()
  const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  return sameDay
    ? `Actualizado hoy a las ${time}`
    : `Actualizado el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${time}`
}

function BigStat({
  value,
  label,
  href,
  tone = 'default',
}: {
  value: number
  label: string
  href?: string
  tone?: 'default' | 'alert'
}) {
  const body = (
    <Card className="h-full p-6 transition-shadow hover:shadow-md">
      <p
        className={`num text-5xl font-semibold leading-none ${
          tone === 'alert' && value > 0 ? 'text-ve-danger' : 'text-ve-ink'
        }`}
      >
        {value}
      </p>
      <p className="mt-3 text-sm text-ve-muted">{label}</p>
    </Card>
  )
  return href ? (
    <Link href={href} className="block rounded-2xl" aria-label={`${value} ${label}`}>
      {body}
    </Link>
  ) : (
    body
  )
}

export default async function BriefingPage() {
  const user = await getAuthUser()
  // The layout already redirects; this narrows the type.
  if (!user) return null

  let stats: DashboardStats | null = null
  let matches: ClientMatch[] = []
  let items: RegulatoryItem[] = []
  let clientCount = 0
  let loadError = false
  try {
    const [s, m, r, c] = await Promise.all([
      fetchStats(user.gestoriaId),
      fetchMatches(user.gestoriaId),
      fetchRegulatoryItems(),
      fetchClients(user.gestoriaId),
    ])
    stats = s
    matches = m
    items = r
    clientCount = c.length
  } catch (e) {
    console.error('[e/briefing] load failed', e)
    loadError = true
  }

  const first = user.fullName?.trim().split(/\s+/)[0]
  const today = new Date().toISOString().slice(0, 10)

  if (loadError || !stats) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl">Buenos días{first ? `, ${first}` : ''}</h1>
        <ErrorState message="No se ha podido cargar el resumen de hoy." />
        <Link href="/e" className={LinkButtonClass()}>
          Reintentar
        </Link>
      </div>
    )
  }

  const urgent = matches
    .filter((m) => isOpen(m.status) && m.deadline && daysUntil(m.deadline) <= 7)
    .sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''))
  const headlines = [...items].sort((a, b) => a.section.localeCompare(b.section)).slice(0, 5)

  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium capitalize text-ve-accent-strong">{formatLongDate(today)}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Buenos días{first ? `, ${first}` : ''}</h1>
          <p className="mt-3 max-w-xl text-base text-ve-muted">
            {stats.pendingActions === 0
              ? 'No tienes acciones pendientes. Buen trabajo.'
              : `Hoy tienes ${plural(stats.pendingActions, 'acción pendiente', 'acciones pendientes')} para tu cartera de ${plural(clientCount, 'cliente', 'clientes')}.`}
          </p>
          <p className="mt-1 text-sm text-ve-muted">{syncLabel(stats.lastSyncAt)}</p>
        </div>
        <Link href="/e/matches?status=pendiente" className={LinkButtonClass('primary')}>
          Revisar pendientes
        </Link>
      </header>

      <section aria-label="Cifras de hoy" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <BigStat value={stats.boeItemsToday} label={stats.boeItemsToday === 1 ? 'disposición hoy' : 'disposiciones hoy'} href="/e/regulatory" />
        <BigStat value={stats.pendingActions} label={stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes'} href="/e/matches?status=pendiente" />
        <BigStat value={stats.dueThisWeek} label={stats.dueThisWeek === 1 ? 'vence esta semana' : 'vencen esta semana'} href="/e/matches?status=pendiente" />
        <BigStat value={stats.overdueCount} label={stats.overdueCount === 1 ? 'acción vencida' : 'acciones vencidas'} href="/e/matches?overdue=1" tone="alert" />
      </section>

      <div className="grid gap-10 lg:grid-cols-5">
        <section className="lg:col-span-3" aria-labelledby="urgent-h">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="urgent-h" className="text-xl">Requieren atención</h2>
            <Link href="/e/matches" className="text-sm font-medium text-ve-accent-strong hover:underline">
              Ver todas las acciones
            </Link>
          </div>
          {urgent.length === 0 ? (
            <EmptyState
              title="Nada urgente esta semana"
              hint="No hay acciones vencidas ni con plazo en los próximos 7 días."
            />
          ) : (
            <Card className="divide-y divide-ve-line overflow-hidden">
              {urgent.slice(0, 6).map((m) => {
                const dl = deadlineLabel(m.deadline, m.status)
                return (
                  <Link
                    key={m.id}
                    href={`/e/matches?m=${m.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-ve-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ve-ink">{m.clientName}</p>
                      <p className="mt-0.5 truncate text-sm text-ve-muted">{m.requiredAction || m.regulatoryTitle}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className={`text-sm font-medium ${dl.overdue ? 'text-ve-danger' : 'text-ve-body'}`}>
                        {dl.text}
                      </span>
                      <PriorityPill priority={m.priority} />
                    </div>
                  </Link>
                )
              })}
            </Card>
          )}
        </section>

        <section className="lg:col-span-2" aria-labelledby="news-h">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id="news-h" className="text-xl">Titulares del BOE</h2>
            <Link href="/e/regulatory" className="text-sm font-medium text-ve-accent-strong hover:underline">
              Ver el archivo
            </Link>
          </div>
          {headlines.length === 0 ? (
            <EmptyState title="Sin disposiciones hoy" hint="El BOE no publica los domingos ni festivos." />
          ) : (
            <ul className="space-y-3">
              {headlines.map((r) => {
                const url = boeUrl(r.boeRef)
                return (
                  <li key={r.id}>
                    <Card className="p-4">
                      <p className="text-xs font-medium text-ve-muted">
                        Sección {r.section} · {r.department}
                      </p>
                      <p className="mt-1 line-clamp-2 font-medium text-ve-ink">{r.title}</p>
                      {r.aiSummary && <p className="mt-1.5 line-clamp-2 text-sm text-ve-muted">{r.aiSummary}</p>}
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-sm font-medium text-ve-accent-strong hover:underline"
                        >
                          Ver en boe.es
                        </a>
                      )}
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
