import Link from 'next/link'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import StatsRow from '@/components/StatsRow'
import ClientBriefing from '@/components/ClientBriefing'
import UrgentBanner from '@/components/UrgentBanner'
import TeamActions from '@/components/TeamActions'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import Onboarding from '@/components/Onboarding'
import { fetchClients } from '@/lib/queries'
import Footer from '@/components/Footer'
import { fetchStats, fetchRegulatoryItems, fetchMatches } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'

export default async function Home() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const [stats, regulatoryItems, matches, clients] = await Promise.all([
    fetchStats(user.gestoriaId),
    fetchRegulatoryItems(),
    fetchMatches(user.gestoriaId),
    fetchClients(user.gestoriaId),
  ])

  const today = new Date()
  const dateLabel = today.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const firstName = user.fullName ? user.fullName.split(' ')[0] : null
  const pendingLabel = `${stats.pendingActions} ${stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes'}`
  const itemsLabel = `${stats.boeItemsToday} ${stats.boeItemsToday === 1 ? 'disposición' : 'disposiciones'}`

  return (
    <main id="main-content" className="min-h-screen">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1240px] px-6 pb-4 pt-4">
        {/* Hero colour block */}
        <header className="relative overflow-hidden rounded-[2.5rem] bg-terracotta px-8 py-12 text-white md:px-14 md:py-16">
          <div aria-hidden className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-ochre" />
          <div aria-hidden className="absolute -bottom-28 right-32 h-56 w-56 rounded-full bg-terracotta-deep" />
          <div className="relative max-w-3xl">
            <p className="mb-4 text-base font-bold text-peach first-letter:uppercase">{dateLabel}</p>
            <h1 className="font-display text-6xl font-extrabold leading-[0.95] text-white md:text-8xl">
              Buenos días{firstName ? `, ${firstName}` : ''}.
            </h1>
            <p className="mt-6 max-w-xl text-xl leading-snug text-white/95">
              Hoy el BOE ha publicado {itemsLabel} y tienes{' '}
              <strong className="font-extrabold">{pendingLabel}</strong> en tu cartera.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/matches?status=pendiente"
                className="rounded-full bg-ochre px-8 py-4 text-lg font-extrabold text-text-primary shadow-warm transition-transform hover:-translate-y-0.5"
              >
                Revisar pendientes
              </Link>
              <Link
                href="/regulatory"
                className="rounded-full border-2 border-white/70 px-8 py-4 text-lg font-bold text-white transition-colors hover:bg-white hover:text-terracotta-deep"
              >
                Ver el BOE de hoy
              </Link>
            </div>
          </div>
        </header>

        {clients.length === 0 && (
          <div className="mt-8">
            <Onboarding />
          </div>
        )}

        <div className="mt-10">
          <StatsRow stats={stats} />
        </div>

        <div className="mt-10">
          <UrgentBanner matches={matches} />
        </div>

        <section className="mt-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-4xl font-extrabold md:text-5xl">Tus clientes hoy</h2>
            <Link href="/clients" className="rounded-full bg-sand px-5 py-2 text-sm font-bold hover:bg-ochre transition-colors">
              Ver todos los clientes →
            </Link>
          </div>
          <ClientBriefing matches={matches} />
        </section>

        <div className="mt-16 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <section className="lg:col-span-7">
            <h2 className="mb-6 font-display text-4xl font-extrabold">Tareas del equipo</h2>
            <TeamActions matches={matches} />
          </section>
          <aside className="lg:col-span-5">
            <h2 className="mb-6 font-display text-4xl font-extrabold">Lo más importante del BOE</h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
