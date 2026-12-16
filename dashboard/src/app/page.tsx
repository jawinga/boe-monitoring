import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import StatsRow from '@/components/StatsRow'
import UrgentBanner from '@/components/UrgentBanner'
import TeamActions from '@/components/TeamActions'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import Onboarding from '@/components/Onboarding'
import { fetchClients } from '@/lib/queries'
import Footer from '@/components/Footer'
import { LinkButton, PageHeader } from '@/components/ui'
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
  const disposiciones = `${stats.boeItemsToday} ${stats.boeItemsToday === 1 ? 'disposición' : 'disposiciones'}`
  const acciones = `${stats.pendingActions} ${stats.pendingActions === 1 ? 'acción pendiente' : 'acciones pendientes'}`

  const sectionTitle = (text: string) => (
    <h2
      className="mb-4 text-2xl text-ink"
      style={{ fontFamily: 'var(--ds-font-serif)', fontWeight: 400, fontSize: 'var(--ds-text-xl)', lineHeight: 1.2 }}
    >
      {text}
    </h2>
  )

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <main id="main-content" className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          kicker={dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)}
          title={`Buenos días${firstName ? `, ${firstName}` : ''}.`}
          description={`Hoy hay ${disposiciones} en el BOE y tienes ${acciones}.`}
          actions={
            <LinkButton variant="primary" href="/matches?status=pendiente">
              Revisar pendientes
            </LinkButton>
          }
        />

        {clients.length === 0 && <Onboarding />}

        <div className="mb-8">
          <UrgentBanner matches={matches} />
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-10 lg:col-span-8">
            <section aria-labelledby="home-stats">
              <div id="home-stats">{sectionTitle('Resumen del día')}</div>
              <StatsRow stats={stats} />
            </section>

            <section aria-labelledby="home-team">
              <div id="home-team">{sectionTitle('Tareas del equipo')}</div>
              <TeamActions matches={matches} />
            </section>
          </div>

          <aside className="lg:col-span-4" aria-labelledby="home-reg">
            <div id="home-reg">{sectionTitle('Titulares regulatorios')}</div>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  )
}
