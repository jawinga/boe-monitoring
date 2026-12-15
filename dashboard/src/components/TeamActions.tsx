import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-butter text-accent-warning',
  en_curso:   'bg-peach text-accent-danger',
  completada: 'bg-sage text-accent-success',
  descartada: 'bg-sand text-text-muted line-through',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

const AVATARS = ['bg-terracotta text-white', 'bg-ochre text-text-primary', 'bg-bg-dark text-text-inverse', 'bg-accent-success text-white']

function formatDeadline(iso: string | null): string {
  if (!iso) return 'Sin plazo'
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso) < TODAY
}

interface TeamGroup {
  name: string
  matches: ClientMatch[]
  pendingCount: number
}

function groupByTeamMember(matches: ClientMatch[]): TeamGroup[] {
  const map = new Map<string, ClientMatch[]>()
  for (const m of matches) map.set(m.assignedTo, [...(map.get(m.assignedTo) ?? []), m])

  return Array.from(map.entries())
    .map(([name, items]) => ({
      name,
      matches: items.sort((a, b) => {
        const aDate = a.deadline ? new Date(a.deadline).getTime() : Infinity
        const bDate = b.deadline ? new Date(b.deadline).getTime() : Infinity
        return aDate - bDate
      }),
      pendingCount: items.filter((m) => m.status === 'pendiente').length,
    }))
    .sort((a, b) => b.pendingCount - a.pendingCount)
}

export default function TeamActions({ matches }: { matches: ClientMatch[] }) {
  const active = matches.filter((m) => m.status !== 'completada' && m.status !== 'descartada')
  const groups = groupByTeamMember(active)

  if (groups.length === 0) {
    return (
      <div className="rounded-[2rem] bg-sage p-10 text-center">
        <p className="font-display text-2xl font-extrabold">Sin tareas pendientes</p>
        <p className="mt-1 text-text-secondary">Nadie del equipo tiene acciones abiertas.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group, gi) => (
        <div key={group.name || 'unassigned'} className="rounded-[2rem] bg-bg-elevated p-5 shadow-warm">
          <div className="mb-3 flex items-center gap-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-full text-base font-extrabold ${AVATARS[gi % AVATARS.length]}`}>
              {(group.name || '?').slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="text-lg font-extrabold leading-tight">{group.name || 'Sin asignar'}</p>
              <p className="text-sm text-text-secondary">
                {group.matches.length} {group.matches.length === 1 ? 'acción' : 'acciones'}
                {group.pendingCount > 0 ? ` · ${group.pendingCount} ${group.pendingCount === 1 ? 'pendiente' : 'pendientes'}` : ''}
              </p>
            </div>
          </div>
          <ul className="flex flex-col gap-2">
            {group.matches.map((match) => {
              const overdue = isOverdue(match.deadline)
              return (
                <li key={match.id}>
                  <Link
                    href={`/matches?match=${encodeURIComponent(match.id)}`}
                    className="block rounded-2xl bg-bg-primary px-4 py-3 transition-colors hover:bg-sand"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-extrabold">{match.clientName}</p>
                        <p className="line-clamp-1 text-sm text-text-secondary">{match.requiredAction}</p>
                      </div>
                      <PriorityBadge priority={match.priority} />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className={overdue ? 'rounded-full bg-terracotta px-3 py-1 text-white' : 'text-text-secondary'}>
                        {overdue ? 'Vencida · ' : 'Vence '}
                        {formatDeadline(match.deadline)}
                      </span>
                      <span className={`rounded-full px-3 py-1 ${STATUS_STYLES[match.status]}`}>{STATUS_LABELS[match.status]}</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
