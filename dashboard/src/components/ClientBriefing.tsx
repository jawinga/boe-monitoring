import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'

const TONES = [
  'bg-peach', 'bg-butter', 'bg-sage', 'bg-sand',
]
const BLOBS = ['bg-terracotta text-white', 'bg-ochre text-text-primary', 'bg-bg-dark text-text-inverse', 'bg-accent-success text-white']

function initials(name: string) {
  const parts = name.replace(/[.,]/g, '').split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

function formatDeadline(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

/** Client-card-led briefing: who needs us today, grouped by client. */
export default function ClientBriefing({ matches }: { matches: ClientMatch[] }) {
  const active = matches.filter((m) => m.status === 'pendiente' || m.status === 'en_curso')
  const byClient = new Map<string, ClientMatch[]>()
  for (const m of active) byClient.set(m.clientName, [...(byClient.get(m.clientName) ?? []), m])

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const cards = Array.from(byClient.entries())
    .map(([name, items]) => {
      const dated = items.filter((i) => i.deadline).sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
      const next = dated[0]
      const overdue = dated.filter((i) => new Date(i.deadline!) < today).length
      return { name, items, next, overdue, high: items.some((i) => i.priority === 'alta') }
    })
    .sort((a, b) => b.overdue - a.overdue || Number(b.high) - Number(a.high) || b.items.length - a.items.length)

  if (cards.length === 0) {
    return (
      <div className="rounded-[2rem] bg-sage p-10 text-center">
        <p className="font-display text-3xl font-extrabold">Todo al día</p>
        <p className="mt-2 text-text-secondary">Ningún cliente tiene acciones pendientes ahora mismo.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {cards.slice(0, 6).map((c, i) => (
        <Link
          key={c.name}
          href={`/matches?search=${encodeURIComponent(c.name)}`}
          className={`group flex flex-col justify-between overflow-hidden rounded-[2rem] p-6 transition-all hover:-translate-y-1 hover:shadow-lift ${TONES[i % TONES.length]} ${i === 0 ? 'border-t-8 border-terracotta' : ''}`}
        >
          <div className="flex items-start justify-between gap-3">
            <span className={`flex h-14 w-14 items-center justify-center rounded-full font-display text-xl font-extrabold ${BLOBS[i % BLOBS.length]}`}>
              {initials(c.name)}
            </span>
            {c.overdue > 0 && (
              <span className="rounded-full bg-terracotta px-3 py-1 text-xs font-bold text-white">
                {c.overdue} {c.overdue === 1 ? 'vencida' : 'vencidas'}
              </span>
            )}
          </div>
          <div className="mt-8">
            <h3 className="font-display text-2xl font-extrabold leading-tight">{c.name}</h3>
            <p className="mt-2 text-base font-bold text-text-secondary">
              {c.items.length} {c.items.length === 1 ? 'acción' : 'acciones'}
              {c.next?.deadline ? ` · vence ${formatDeadline(c.next.deadline)}` : ''}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-text-secondary">{c.next?.requiredAction ?? c.items[0].requiredAction}</p>
            <p className="mt-4 text-sm font-bold text-terracotta-deep group-hover:underline">Ver acciones →</p>
          </div>
        </Link>
      ))}
    </div>
  )
}
