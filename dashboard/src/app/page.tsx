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

  const firstName = user.fullName ? user.fullName.split(' ')[0] : null
  const summary = [
    plural(briefing.length, 'cliente', 'clientes') + ' con acciones',
    plural(openCount, 'acción abierta', 'acciones abiertas'),
    plural(stats.boeItemsToday, 'disposición hoy', 'disposiciones hoy'),
  ]

  return (
    <main className="min-h-screen">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1180px] px-6 py-14">
        <header className="portal-hero relative mb-20 overflow-hidden rounded-[2rem] px-8 py-16 md:px-16 md:py-24">
          <div className="portal-ribbon" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <p className="mb-6 text-[0.95rem] font-semibold capitalize text-text-muted">
              {dateLabel}{lastSync ? ` · ${lastSync}` : ''}
            </p>
            <h1 className="text-5xl font-semibold leading-[1.1] tracking-[-0.03em] md:text-6xl">
              Buenos días{firstName ? `, ${firstName}` : ''}.{' '}
              <span className="text-text-muted">Esto es lo que toca hoy con sus clientes.</span>
            </h1>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/matches?status=pendiente"
                className="rounded-full bg-text-primary px-7 py-3.5 font-bold text-text-inverse transition-transform hover:-translate-y-0.5"
              >
                Revisar pendientes
              </Link>
              <Link
                href="/clients"
                className="rounded-full bg-white/70 px-7 py-3.5 font-bold text-text-primary ring-1 ring-border-heavy transition-colors hover:bg-white"
              >
                Ver clientes
              </Link>
            </div>
          </div>
          <ul className="relative mt-16 grid gap-px overflow-hidden rounded-2xl bg-border-light sm:grid-cols-3">
            {summary.map((t) => (
              <li key={t} className="bg-bg-elevated/90 px-6 py-5 text-[1.05rem] font-semibold">{t}</li>
            ))}
          </ul>
          {overdueClients > 0 && (
            <p className="relative mt-4 inline-block rounded-full bg-accent-danger-bg px-4 py-1.5 text-sm font-bold text-accent-danger">
              {plural(overdueClients, 'cliente', 'clientes')} con plazo vencido
            </p>
          )}
        </header>

        {briefing.length === 0 ? (
          <section className="portal-card mb-14 p-12 text-center">
            <h2 className="text-3xl font-semibold">No hay acciones abiertas</h2>
            <p className="mx-auto mt-3 max-w-md text-text-secondary">
              Ningún cliente tiene acciones pendientes o en curso. Puede consultar el archivo de disposiciones publicadas.
            </p>
            <Link href="/regulatory" className="mt-6 inline-block rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-deep">
              Ver disposiciones
            </Link>
          </section>
        ) : (
          <section className="mb-24" aria-labelledby="clientes-hoy">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id="clientes-hoy" className="text-3xl font-semibold tracking-[-0.02em]">
                Sus clientes, por urgencia
              </h2>
              <Link href="/clients" className="font-bold text-brand hover:text-brand-deep">
                Ver todos los clientes →
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {briefing.map((w) => (
                <ClientBriefCard key={w.cif} workload={w} />
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="mb-5 text-3xl font-semibold tracking-[-0.02em]">Resumen que recibirá su equipo</h2>
            <DigestPreview matches={matches} reviewed={stats.boeItemsToday} />
          </div>
          <aside className="lg:col-span-5">
            <h2 className="mb-5 text-3xl font-semibold tracking-[-0.02em]">Titulares del BOE</h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
