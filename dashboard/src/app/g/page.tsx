import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth'
import { sql } from '@/lib/db'
import { fetchClients, fetchMatches, fetchRegulatoryItems, fetchStats } from '@/lib/queries'
import { buildDeliverables, todayISO } from '@/lib/outbox'
import Mesa from '@/components/mesa/Mesa'

export const dynamic = 'force-dynamic'

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export default async function LaMesa() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  let data
  try {
    const [stats, regulations, matches, clients] = await Promise.all([
      fetchStats(user.gestoriaId),
      fetchRegulatoryItems(),
      fetchMatches(user.gestoriaId),
      fetchClients(user.gestoriaId),
    ])
    data = { stats, regulations, matches, clients }
  } catch (e) {
    console.error('[g] load failed', e)
    return (
      <main id="main-content" className="mesa-wrap mesa-main">
        <div className="mesa-error" role="alert">
          <h1>No hemos podido preparar tu mesa.</h1>
          <p>
            Ha fallado la lectura de datos. No mostramos nada parcial para que no decidas con información incompleta.
          </p>
          <a className="mesa-btn mesa-btn-primary" href="/g">Reintentar</a>
        </div>
      </main>
    )
  }

  const { stats, regulations, matches, clients } = data
  const today = todayISO()
  const signer = user.fullName ?? 'El equipo de la gestoría'
  const deliverables = buildDeliverables(matches, clients, regulations, signer, today)

  // Disposiciones published today that touch at least one open item.
  const todaysRegIds = new Set(regulations.filter((r) => r.publicationDate === today).map((r) => r.id))
  const affectingToday = new Set(deliverables.filter((d) => todaysRegIds.has(d.regulationId)).map((d) => d.regulationId)).size

  const now = new Date()
  const dateLine = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} de ${MONTHS[now.getMonth()]}`
  const firstName = user.fullName?.split(' ')[0] ?? null

  return (
    <main id="main-content">
      <Mesa
        deliverables={deliverables}
        clients={clients}
        regulations={regulations}
        totalClients={clients.length}
        boeItemsToday={stats.boeItemsToday}
        affectingToday={affectingToday}
        dateLine={dateLine}
        firstName={firstName}
        lastSyncAt={stats.lastSyncAt}
        demo={!sql}
      />
    </main>
  )
}
