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

      <div className="mx-auto max-w-[1180px] px-6 py-12">
        <header className="mb-14 rounded-[2rem] bg-brand px-8 py-10 text-white shadow-[0_24px_50px_-24px_rgba(143,61,32,0.7)] md:px-12 md:py-12">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-[0.95rem] font-semibold capitalize text-white/80">{dateLabel}</p>
              <h1 className="text-4xl font-extrabold !text-white md:text-5xl">
                Buenos días{firstName ? `, ${firstName}` : ''} 👋
              </h1>
              <p className="mt-3 max-w-md text-lg text-white/90">
                Esto es lo que toca hoy con sus clientes.
              </p>
              {lastSync && <p className="mt-3 text-sm text-white/75">{lastSync}</p>}
            </div>
            <div className="flex flex-col gap-4 md:items-end">
              <ul className="flex flex-wrap gap-2 md:justify-end">
                {summary.map((t) => (
                  <li key={t} className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold">{t}</li>
                ))}
                {overdueClients > 0 && (
                  <li className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-accent-danger">
                    {plural(overdueClients, 'cliente', 'clientes')} con plazo vencido
                  </li>
                )}
              </ul>
              <Link
                href="/matches?status=pendiente"
                className="inline-block rounded-full bg-white px-6 py-3 font-extrabold text-brand-deep shadow-lg transition-transform hover:-translate-y-0.5"
              >
                Revisar pendientes
              </Link>
            </div>
          </div>
        </header>

        {briefing.length === 0 ? (
          <section className="portal-card mb-14 p-12 text-center">
            <h2 className="text-3xl font-extrabold">No hay acciones abiertas</h2>
            <p className="mx-auto mt-3 max-w-md text-text-secondary">
              Ningún cliente tiene acciones pendientes o en curso. Puede consultar el archivo de disposiciones publicadas.
            </p>
            <Link href="/regulatory" className="mt-6 inline-block rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-deep">
              Ver disposiciones
            </Link>
          </section>
        ) : (
          <section className="mb-16" aria-labelledby="clientes-hoy">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id="clientes-hoy" className="text-2xl font-extrabold">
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

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="mb-5 text-2xl font-extrabold">Resumen que recibirá su equipo</h2>
            <DigestPreview matches={matches} reviewed={stats.boeItemsToday} />
          </div>
          <aside className="lg:col-span-5">
            <h2 className="mb-5 text-2xl font-extrabold">Titulares del BOE</h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
