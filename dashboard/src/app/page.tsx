import Link from 'next/link'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import StatsRow from '@/components/StatsRow'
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

  return (
    <main id="main-content" className="min-h-screen border-t-[8px] border-border-heavy">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        <header className="mb-12 border-b-2 border-border-heavy pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Edición Diaria · {dateLabel}
              </p>
              <h1 className="font-serif text-5xl md:text-6xl font-bold tracking-tight text-text-primary">
                Buenos días{user.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}.
              </h1>
            </div>
            
            <div className="text-right font-mono text-sm uppercase text-text-secondary md:max-w-none">
              <p className="border-l border-border-light pl-4 py-1">
                <span className="block">{stats.boeItemsToday} {stats.boeItemsToday === 1 ? 'disposición' : 'disposiciones'}</span>
                <span className="block font-bold text-text-primary">{stats.pendingActions} {stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes'}</span>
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

        {clients.length === 0 && <Onboarding />}

        <div className="mb-8">
          <UrgentBanner matches={matches} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Main Column */}
          <div className="lg:col-span-8 flex flex-col gap-12">
            <section>
              <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
                Métricas Clave
              </h2>
              <StatsRow stats={stats} />
            </section>
            
            <section>
              <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
                Acciones de Equipo
              </h2>
              <TeamActions matches={matches} />
            </section>
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-border-heavy pt-8 lg:pt-0 lg:pl-8">
            <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
              Titulares Regulatorios
            </h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
