import Link from 'next/link'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import ClientBriefCard from '@/components/ClientBriefCard'
import DigestPreview from '@/components/DigestPreview'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import Footer from '@/components/Footer'
import { formatLastSync } from '@/components/StatsRow'
import { fetchStats, fetchRegulatoryItems, fetchMatches } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'
import { workloadsByClient, plural, isOpen } from '@/lib/portal'

export default async function Home() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const [stats, regulatoryItems, matches] = await Promise.all([
    fetchStats(user.gestoriaId),
    fetchRegulatoryItems(),
    fetchMatches(user.gestoriaId),
  ])

  const briefing = workloadsByClient(matches).filter((w) => w.open.length > 0)
  const openCount = matches.filter(isOpen).length
  const overdueClients = briefing.filter((w) => w.overdue > 0).length
  const lastSync = formatLastSync(stats.lastSyncAt)
  const today = new Date()
  const dateLabel = today.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        <header className="mb-12 border-b-2 border-border-heavy pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Parte matinal · {dateLabel}
              </p>
              <h1 className="font-serif text-5xl md:text-6xl font-bold tracking-tight text-text-primary">
                Buenos días{user.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}.
              </h1>
              {lastSync && (
                <p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-text-secondary">{lastSync}</p>
              )}
            </div>

            <div className="text-right font-mono text-sm uppercase text-text-secondary">
              <p className="border-l border-border-light py-1 pl-4">
                <span className="block font-bold text-text-primary">
                  {plural(briefing.length, 'cliente', 'clientes')} con acciones
                </span>
                <span className="block">{plural(openCount, 'acción abierta', 'acciones abiertas')}</span>
                <span className="block">{plural(stats.boeItemsToday, 'disposición hoy', 'disposiciones hoy')}</span>
                {overdueClients > 0 && (
                  <span className="block font-bold text-accent-danger">{plural(overdueClients, 'cliente', 'clientes')} con plazo vencido</span>
                )}
              </p>
              <Link
                href="/matches?status=pendiente"
                className="mt-4 inline-block border-2 border-border-heavy bg-text-primary px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-bg-elevated transition-colors hover:bg-bg-elevated hover:text-text-primary"
              >
                Revisar pendientes
              </Link>
            </div>
          </div>
        </header>

        {briefing.length === 0 ? (
          <section className="mb-12 border-2 border-border-heavy bg-bg-elevated p-10 text-center">
            <h2 className="font-serif text-3xl font-bold">No hay acciones abiertas</h2>
            <p className="mx-auto mt-2 max-w-md font-sans text-sm text-text-secondary">
              Ningún cliente tiene acciones pendientes o en curso. Puede consultar el archivo de disposiciones publicadas.
            </p>
            <Link href="/regulatory" className="mt-5 inline-block border-2 border-border-heavy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-text-primary hover:text-bg-elevated">
              Ver disposiciones
            </Link>
          </section>
        ) : (
          <section className="mb-14" aria-labelledby="clientes-hoy">
            <div className="mb-6 flex items-end justify-between border-b border-border-heavy pb-2">
              <h2 id="clientes-hoy" className="font-sans text-xs font-bold uppercase tracking-widest">
                Sus clientes, por urgencia
              </h2>
              <Link href="/clients" className="font-mono text-[10px] font-bold uppercase tracking-widest underline">
                Ver todos los clientes
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {briefing.map((w) => (
                <ClientBriefCard key={w.cif} workload={w} />
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <h2 className="mb-6 border-b border-border-heavy pb-2 font-sans text-xs font-bold uppercase tracking-widest">
              Resumen que recibirá su equipo
            </h2>
            <DigestPreview matches={matches} reviewed={stats.boeItemsToday} />
          </div>
          <aside className="border-t border-border-heavy pt-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <h2 className="mb-6 border-b border-border-heavy pb-2 font-sans text-xs font-bold uppercase tracking-widest">
              Titulares del BOE
            </h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
