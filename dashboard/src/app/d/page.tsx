import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth'
import { fetchClients, fetchMatches, fetchMatchStats, fetchRegulatoryItems, fetchStats } from '@/lib/queries'
import { boeSourceUrl, isOpen, longDate, pluralActions, relativeDays, shortDate, todayISO } from '@/lib/midnight'
import { ErrorPanel, Kbd, PageHeader, PriorityIcon, SectionChip, StatusIcon } from '@/components/midnight/ui'

export const dynamic = 'force-dynamic'

function plusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

function Stat({ href, value, label, hint }: { href: string; value: number; label: string; hint?: string }) {
  return (
    <Link href={href} className="group flex flex-col gap-1 border-r border-[var(--m-border)] px-4 py-3 last:border-r-0 hover:bg-[var(--m-hover)]">
      <span className="m-serif text-[28px] font-medium leading-none tracking-tight text-[var(--m-text)]">{value}</span>
      <span className="text-[12px] text-[var(--m-text-2)]">{label}</span>
      {hint && <span className="m-label">{hint}</span>}
    </Link>
  )
}

export default async function MorningBriefing() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  let data
  try {
    const [stats, items, matches, clients, matchStats] = await Promise.all([
      fetchStats(user.gestoriaId),
      fetchRegulatoryItems(),
      fetchMatches(user.gestoriaId),
      fetchClients(user.gestoriaId),
      fetchMatchStats(user.gestoriaId),
    ])
    data = { stats, items, matches, clients, matchStats }
  } catch (e) {
    console.error('[d/home] load failed', e)
    return (
      <>
        <PageHeader title="Resumen" />
        <ErrorPanel
          title="No se ha podido cargar el resumen"
          detail="Hay un problema al leer los datos. No se muestra ningún dato parcial para evitar decisiones con información incompleta."
        />
        <div className="flex justify-center">
          <Link href="/d" className="m-btn">Reintentar</Link>
        </div>
      </>
    )
  }

  const { stats, items, matches, clients, matchStats } = data
  const today = todayISO()
  const weekEnd = plusDays(today, 7)
  const open = matches.filter((m) => isOpen(m.status))
  const attention = open
    .filter((m) => m.deadline && m.deadline <= weekEnd)
    .sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''))
  const clientsWithOpen = new Set(open.map((m) => m.clientCIF.toUpperCase()))

  const byClient = new Map<string, { name: string; cif: string; open: number; next: string | null }>()
  for (const m of open) {
    const k = m.clientCIF.toUpperCase()
    const cur = byClient.get(k) ?? { name: m.clientName, cif: m.clientCIF, open: 0, next: null }
    cur.open += 1
    if (m.deadline && (!cur.next || m.deadline < cur.next)) cur.next = m.deadline
    byClient.set(k, cur)
  }
  const clientRows = [...byClient.values()]
    .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || b.open - a.open)
    .slice(0, 8)

  const syncLabel = stats.lastSyncAt
    ? new Date(stats.lastSyncAt).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }).replace('.', '')
    : null
  const firstName = user.fullName?.split(' ')[0]
  const sorted = [...items].sort((a, b) => a.section.localeCompare(b.section))

  return (
    <>
      <PageHeader
        title="Resumen"
        meta={<>{longDate(today)} · {syncLabel ? `sincronizado ${syncLabel}` : 'sin sincronización registrada'}</>}
      >
        <Link href="/d/matches?status=pendiente" className="m-btn m-btn-primary">
          Revisar pendientes <Kbd>G</Kbd><Kbd>M</Kbd>
        </Link>
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-[var(--m-border)] px-4 py-4">
          <p className="m-serif text-[22px] font-medium tracking-tight">
            Buenos días{firstName ? `, ${firstName}` : ''}.{' '}
            <span className="text-[var(--m-text-2)]">
              {open.length === 0
                ? 'No tienes acciones abiertas.'
                : `${pluralActions(open.length)} abiertas en ${clientsWithOpen.size} ${clientsWithOpen.size === 1 ? 'cliente' : 'clientes'}.`}
            </span>
          </p>
        </div>

        {/* Real figures for the day — no trends, no estimates */}
        <div className="grid grid-cols-2 border-b border-[var(--m-border)] md:grid-cols-4">
          <Stat href="/d/regulatory" value={stats.boeItemsToday} label={stats.boeItemsToday === 1 ? 'disposición revisada hoy' : 'disposiciones revisadas hoy'} />
          <Stat href="/d/matches?status=pendiente" value={stats.pendingActions} label={stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes'} />
          <Stat href="/d/matches?open=1&sort=deadline" value={stats.dueThisWeek} label="vencen esta semana" />
          <Stat href="/d/matches?overdue=1" value={stats.overdueCount} label={stats.overdueCount === 1 ? 'vencida' : 'vencidas'} />
        </div>

        {clients.length === 0 && (
          <div className="flex items-center gap-3 border-b border-[var(--m-border)] bg-[var(--m-accent-soft)] px-4 py-3 text-[13px]">
            <span>Aún no hay clientes en la cartera: sin ellos no hay cruce con la normativa.</span>
            <Link href="/d/clients" className="m-btn m-btn-primary ml-auto">Añadir clientes</Link>
          </div>
        )}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 lg:border-r lg:border-[var(--m-border)]">
            <h2 className="m-section-title flex h-9 items-center justify-between border-b border-[var(--m-border)] px-4">
              <span>Vencen en 7 días o ya vencidas</span>
              <span className="m-mono text-[11px] text-[var(--m-text-3)]">{attention.length}</span>
            </h2>
            {attention.length === 0 ? (
              <p className="m-row px-4 py-6 text-[13px] text-[var(--m-text-2)]">
                Ninguna acción abierta vence en los próximos 7 días.
              </p>
            ) : (
              attention.slice(0, 12).map((m) => {
                const late = !!m.deadline && m.deadline < today
                return (
                  <Link key={m.id} href={`/d/matches?match=${m.id}`} className="m-row m-row-hover flex h-9 items-center gap-3 px-4">
                    <PriorityIcon priority={m.priority} />
                    <StatusIcon status={m.status} />
                    <span className="w-[26%] min-w-[110px] shrink-0 truncate text-[13px]">{m.clientName}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--m-text-2)]">{m.requiredAction || m.regulatoryTitle}</span>
                    <span className={`m-mono shrink-0 text-[11.5px] ${late ? 'text-[var(--m-danger)]' : 'text-[var(--m-text-2)]'}`}>
                      {shortDate(m.deadline)} · {relativeDays(m.deadline)}
                    </span>
                  </Link>
                )
              })
            )}
            {attention.length > 12 && (
              <Link href="/d/matches?open=1&sort=deadline" className="flex h-9 items-center px-4 text-[12px] text-[var(--m-accent)] hover:underline">
                Ver las {attention.length} acciones →
              </Link>
            )}

            <h2 className="m-section-title mt-0 flex h-9 items-center justify-between border-b border-t border-[var(--m-border)] px-4">
              <span>Carga por cliente</span>
              <span className="m-mono text-[11px] text-[var(--m-text-3)]">{clientsWithOpen.size}</span>
            </h2>
            {clientRows.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-[var(--m-text-2)]">Ningún cliente tiene acciones abiertas.</p>
            ) : (
              clientRows.map((c) => (
                <Link key={c.cif} href={`/d/matches?q=${encodeURIComponent(c.cif)}&open=1`} className="m-row m-row-hover flex h-9 items-center gap-3 px-4">
                  <span className="min-w-0 flex-1 truncate text-[13px]">{c.name}</span>
                  <span className="m-mono text-[11px] text-[var(--m-text-3)]">{c.cif}</span>
                  <span className="m-mono w-[84px] text-right text-[11.5px] text-[var(--m-text-2)]">{pluralActions(c.open)}</span>
                  <span className="m-mono w-[64px] text-right text-[11.5px] text-[var(--m-text-3)]">{shortDate(c.next)}</span>
                </Link>
              ))
            )}
          </div>

          <aside className="min-w-0 border-t border-[var(--m-border)] lg:border-t-0">
            <h2 className="m-section-title flex h-9 items-center justify-between border-b border-[var(--m-border)] px-4">
              <span>Titulares del BOE de hoy</span>
              <Link href="/d/regulatory" className="text-[11px] text-[var(--m-accent)] hover:underline">Archivo →</Link>
            </h2>
            {sorted.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-[var(--m-text-2)]">
                Todavía no hay disposiciones de hoy en el sistema. El BOE no se publica los domingos.
                {syncLabel ? ` Última sincronización: ${syncLabel}.` : ''}
              </p>
            ) : (
              sorted.slice(0, 10).map((it) => {
                const url = boeSourceUrl(it.boeRef)
                const n = matchStats.affectedByRegulation[it.id] ?? 0
                return (
                  <div key={it.id} className="m-row px-4 py-2.5">
                    <div className="mb-1 flex items-center gap-2">
                      <SectionChip section={it.section} />
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="m-mono text-[11px] text-[var(--m-text-3)] hover:text-[var(--m-accent)]">
                          {it.boeRef} ↗
                        </a>
                      ) : null}
                      <span className="m-mono ml-auto text-[11px] text-[var(--m-text-3)]">
                        {n > 0 ? (
                          <Link href={`/d/matches?regulation=${it.id}`} className="text-[var(--m-accent)] hover:underline">
                            {n} {n === 1 ? 'cliente' : 'clientes'}
                          </Link>
                        ) : (
                          '0 clientes'
                        )}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[13px] leading-snug">{it.title}</p>
                  </div>
                )
              })
            )}
          </aside>
        </div>
      </div>
    </>
  )
}
