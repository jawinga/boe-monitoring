import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import StatsRow from '@/components/StatsRow'
import UrgentBanner from '@/components/UrgentBanner'
import TeamActions from '@/components/TeamActions'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import Footer from '@/components/Footer'
import Link from 'next/link'
import { countActions, countRegulations } from '@/lib/labels'
import { fetchStats, fetchRegulatoryItems, fetchMatches, fetchLastSync } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'

function syncLabel(iso: string): string {
  const d = new Date(iso)
  const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay
    ? `Actualizado hoy a las ${time}`
    : `Actualizado el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${time}`
}

export default async function Home() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const [stats, regulatoryItems, matches, lastSync] = await Promise.all([
    fetchStats(user.gestoriaId),
    fetchRegulatoryItems(),
    fetchMatches(user.gestoriaId),
    fetchLastSync(),
  ])

  const today = new Date()
  const dateLabel = today.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <main id="main" className="min-h-screen border-t-[8px] border-border-heavy">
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
            
            <div className="font-mono text-xs uppercase tracking-widest text-text-secondary md:text-right flex flex-col gap-3 md:items-end">
              <p>
                {countRegulations(stats.boeItemsToday)} · <span className="font-bold text-text-primary">{countActions(stats.pendingActions)} abiertas</span>
              </p>
              <p>
                {lastSync ? syncLabel(lastSync) : 'Datos de demostración'}
                {' · '}
                <a href="https://www.boe.es/diario_boe/" target="_blank" rel="noopener noreferrer" className="underline hover:text-text-primary">
                  BOE de hoy ↗
                </a>
              </p>
              <Link
                href="/matches?status=pendiente"
                className="bg-text-primary text-bg-elevated px-5 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors font-bold"
              >
                Revisar pendientes
              </Link>
            </div>
          </div>
        </header>

        <div className="mb-8">
          <UrgentBanner matches={matches} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Main Column */}
          <div className="lg:col-span-8 flex flex-col gap-12">
            <section>
              <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
                Resumen de hoy
              </h2>
              <StatsRow stats={stats} />
            </section>
            
            <section>
              <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
                Acciones del equipo
              </h2>
              <TeamActions matches={matches} />
            </section>
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-border-heavy pt-8 lg:pt-0 lg:pl-8">
            <h2 className="font-sans text-xs uppercase tracking-widest border-b border-border-heavy pb-2 mb-6 text-text-primary font-bold">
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
