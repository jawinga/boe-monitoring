import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

function getToday(): Date {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now
}

function endOfWeek(today: Date): Date {
  const d = new Date(today)
  d.setDate(d.getDate() + (7 - d.getDay()))
  d.setHours(23, 59, 59, 999)
  return d
}

function formatDeadline(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function daysUntil(iso: string, today: Date): number {
  const d = new Date(iso)
  d.setHours(0, 0, 0, 0)
  return Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export default function UrgentBanner({ matches }: { matches: ClientMatch[] }) {
  const today = getToday()
  const weekEnd = endOfWeek(today)

  const urgent = matches
    .filter((m) => m.deadline && m.status !== 'completada' && m.status !== 'descartada')
    .map((m) => {
      const d = new Date(m.deadline!)
      d.setHours(0, 0, 0, 0)
      return { match: m, overdue: d < today, thisWeek: d >= today && d <= weekEnd, daysLeft: daysUntil(m.deadline!, today) }
    })
    .filter((i) => i.overdue || i.thisWeek)
    .sort((a, b) => a.daysLeft - b.daysLeft)

  if (urgent.length === 0) return null

  const overdue = urgent.filter((i) => i.overdue)
  const week = urgent.filter((i) => !i.overdue)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {overdue.length > 0 && (
        <Group
          tone="bg-terracotta text-white"
          rowTone="bg-white/15 hover:bg-white/25"
          title={overdue.length === 1 ? 'Una acción vencida' : `${overdue.length} acciones vencidas`}
          items={overdue.map((i) => ({ match: i.match, tag: `Venció el ${formatDeadline(i.match.deadline!)}` }))}
        />
      )}
      {week.length > 0 && (
        <Group
          tone="bg-ochre text-text-primary"
          rowTone="bg-white/40 hover:bg-white/60"
          title={week.length === 1 ? 'Una acción vence esta semana' : `${week.length} acciones vencen esta semana`}
          items={week.map((i) => ({
            match: i.match,
            tag: `${formatDeadline(i.match.deadline!)} · ${i.daysLeft === 0 ? 'hoy' : i.daysLeft === 1 ? 'mañana' : `en ${i.daysLeft} días`}`,
          }))}
        />
      )}
    </div>
  )
}

function Group({
  tone, rowTone, title, items,
}: {
  tone: string
  rowTone: string
  title: string
  items: { match: ClientMatch; tag: string }[]
}) {
  return (
    <section className={`rounded-[2rem] p-6 ${tone}`}>
      <h2 className="mb-4 font-display text-3xl font-extrabold leading-none" style={{ color: 'inherit' }}>{title}</h2>
      <ul className="flex flex-col gap-2">
        {items.map(({ match, tag }) => (
          <li key={match.id}>
            <Link
              href={`/matches?match=${encodeURIComponent(match.id)}`}
              className={`flex flex-col gap-1 rounded-2xl px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${rowTone}`}
            >
              <span className="min-w-0">
                <span className="block truncate text-base font-extrabold">{match.clientName}</span>
                <span className="block truncate text-sm opacity-90">{match.requiredAction}</span>
              </span>
              <span className="flex flex-shrink-0 items-center gap-2">
                <PriorityBadge priority={match.priority} />
                <span className="whitespace-nowrap text-sm font-bold">{tag}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
