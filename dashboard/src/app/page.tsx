import Link from 'next/link'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import RegulatoryHighlights from '@/components/RegulatoryHighlights'
import { fetchStats, fetchRegulatoryItems, fetchMatches } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'
import {
  PRIORITY_RANK,
  STATUS_LABELS,
  deadlineLabel,
  formatDate,
  isMine,
  isOpen,
  isOverdue,
  pluralActions,
} from '@/lib/triage'

function Stat({ label, value, href, tone }: { label: string; value: number; href: string; tone?: 'danger' }) {
  return (
    <Link
      href={href}
      className={`group flex flex-col justify-between border-2 bg-bg-elevated p-4 hover:bg-bg-secondary ${tone === 'danger' && value > 0 ? 'border-accent-danger' : 'border-border-heavy'}`}
    >
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">{label}</span>
      <span className={`mt-3 font-serif text-5xl font-bold leading-none ${tone === 'danger' && value > 0 ? 'text-accent-danger' : ''}`}>{value}</span>
    </Link>
  )
}

export default async function Home() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const [stats, regulatoryItems, matches] = await Promise.all([
    fetchStats(user.gestoriaId),
    fetchRegulatoryItems(),
    fetchMatches(user.gestoriaId),
  ])

  const me = { fullName: user.fullName, email: user.email }
  const open = matches.filter(isOpen)
  const mine = open.filter((m) => isMine(m, me))
  const overdue = open.filter(isOverdue)

  // Queue preview: the user's own actions first, then everyone's, most urgent first
  const urgency = (a: (typeof open)[number], b: (typeof open)[number]) =>
    Number(isOverdue(b)) - Number(isOverdue(a)) ||
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
  const preview = [...(mine.length > 0 ? mine : open)].sort(urgency).slice(0, 6)

  const dateLabel = new Date().toLocaleDateString('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
  const firstName = user.fullName ? user.fullName.split(' ')[0] : null

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1200px] px-6 py-8">
        <header className="mb-6 border-b-2 border-border-heavy pb-5">
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-text-secondary">Resumen de la mañana · {dateLabel}</p>
          <h1 className="font-serif text-5xl font-bold tracking-tight">Buenos días{firstName ? `, ${firstName}` : ''}.</h1>
          <p className="mt-3 max-w-2xl font-sans text-base text-text-secondary">
            {open.length === 0
              ? 'No hay acciones abiertas en este momento.'
              : <>Hay <strong className="text-text-primary">{pluralActions(open.length)}</strong> abiertas
                {overdue.length > 0 && <>, <strong className="text-accent-danger">{overdue.length} {overdue.length === 1 ? 'vencida' : 'vencidas'}</strong></>}
                {mine.length > 0 && <>; <strong className="text-text-primary">{pluralActions(mine.length)}</strong> {mine.length === 1 ? 'es suya' : 'son suyas'}</>}.</>}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/matches?view=pendientes" className="border-2 border-border-heavy bg-text-primary px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-bg-elevated hover:bg-bg-elevated hover:text-text-primary">
              Empezar a revisar
            </Link>
            <Link href="/matches?view=mis-acciones" className="border-2 border-border-heavy px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest hover:bg-text-primary hover:text-bg-elevated">
              Mis acciones
            </Link>
            <span className="self-center font-mono text-[11px] uppercase tracking-widest text-text-muted">
              o pulse <kbd className="border border-border-heavy px-1">⌘K</kbd> para ir a cualquier sitio
            </span>
          </div>
        </header>

        <section aria-label="Cifras de hoy" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Disposiciones hoy" value={stats.boeItemsToday} href="/regulatory" />
          <Stat label="Pendientes" value={stats.pendingActions} href="/matches?view=pendientes" />
          <Stat label="Vencen esta semana" value={stats.dueThisWeek} href="/matches" />
          <Stat label="Vencidas" value={stats.overdueCount} href="/matches?view=vencidas" tone="danger" />
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="lg:col-span-7" aria-labelledby="primeras">
            <h2 id="primeras" className="mb-3 border-b border-border-heavy pb-2 font-sans text-xs font-bold uppercase tracking-widest">
              {mine.length > 0 ? 'Sus acciones más urgentes' : 'Acciones más urgentes'}
            </h2>
            {preview.length === 0 ? (
              <p className="border border-border-heavy bg-bg-elevated p-6 text-center font-sans text-sm text-text-secondary">
                No hay acciones pendientes de revisar.
              </p>
            ) : (
              <ul className="divide-y divide-border-light border-2 border-border-heavy bg-bg-elevated">
                {preview.map((m) => {
                  const rel = deadlineLabel(m.deadline)
                  return (
                    <li key={m.id}>
                      <Link href={`/matches?match=${m.id}`} className="flex items-center gap-3 border-b-0 px-3 py-2.5 hover:bg-bg-primary">
                        <PriorityBadge priority={m.priority} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-sans text-sm font-bold">{m.clientName}</span>
                          <span className="block truncate font-sans text-xs text-text-secondary">{m.regulatoryTitle}</span>
                        </span>
                        <span className={`shrink-0 text-right font-mono text-[11px] ${isOverdue(m) ? 'font-bold text-accent-danger' : 'text-text-secondary'}`}>
                          {m.deadline ? formatDate(m.deadline) : 'Sin plazo'}
                          {rel && <span className="block text-[10px]">{rel}</span>}
                        </span>
                        <span className="hidden shrink-0 font-mono text-[10px] font-bold uppercase text-text-secondary sm:block">{STATUS_LABELS[m.status]}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link href="/matches" className="mt-3 inline-block font-mono text-[11px] font-bold uppercase tracking-widest underline">
              Ver las {matches.length} {matches.length === 1 ? 'acción' : 'acciones'} en la cola →
            </Link>
          </section>

          <aside className="lg:col-span-5" aria-labelledby="titulares">
            <h2 id="titulares" className="mb-3 border-b border-border-heavy pb-2 font-sans text-xs font-bold uppercase tracking-widest">
              Disposiciones de hoy
            </h2>
            <RegulatoryHighlights items={regulatoryItems} />
          </aside>
        </div>
      </div>

      <Footer />
    </main>
  )
}
