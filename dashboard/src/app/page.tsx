import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import StatsRow from '@/components/StatsRow'
import UrgentBanner from '@/components/UrgentBanner'
import TeamActions from '@/components/TeamActions'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import Footer from '@/components/Footer'
import { fetchStats, fetchRegulatoryItems, fetchMatches } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'

export default async function Home() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const [stats, regulatoryItems, matches] = await Promise.all([
    fetchStats(user.gestoriaId),
    fetchRegulatoryItems(),
    fetchMatches(user.gestoriaId),
  ])

  const today = new Date()
  const dateLabel = today.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1100px] space-y-8 px-6 py-8">
        {/* Morning header */}
        <header>
          <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            Buenos días{user.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1.5 text-sm capitalize" style={{ color: '#9ca3af' }}>
            {dateLabel}
          </p>
          <p className="mt-0.5 text-sm" style={{ color: '#6b7280' }}>
            {stats.boeItemsToday} disposiciones publicadas
            {' · '}
            {stats.pendingActions} requieren acción
            {' · '}
            {stats.dueThisWeek > 0
              ? `${stats.dueThisWeek} vencen esta semana`
              : 'Sin vencimientos esta semana'}
          </p>
        </header>

        <UrgentBanner matches={matches} />
        <StatsRow stats={stats} />
        <TeamActions matches={matches} />
        <RegulatoryHighlights items={regulatoryItems} />
      </div>

      <Footer />
    </main>
  )
}
