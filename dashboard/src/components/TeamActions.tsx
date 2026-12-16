import Link from 'next/link'
import type { ClientMatch, Priority } from '@/lib/mock-data'
import { Badge, Card, EmptyState, StatusPill } from '@/components/ui'
import type { Tone } from '@/components/ui'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

const PRIORITY_META: Record<Priority, { label: string; tone: Tone }> = {
  alta: { label: 'Alta', tone: 'accent' },
  media: { label: 'Media', tone: 'warning' },
  baja: { label: 'Baja', tone: 'neutral' },
  informativa: { label: 'Informativa', tone: 'neutral' },
}

/** La Mesa replacement for the legacy PriorityBadge (text + tone, never colour only). */
export function PriorityTag({ priority }: { priority: Priority }) {
  const { label, tone } = PRIORITY_META[priority]
  return <Badge tone={tone}><span className="sr-only">Prioridad </span>{label}</Badge>
}

function formatDeadline(iso: string | null): string {
  if (!iso) return 'Sin plazo'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function isOverdue(iso: string | null): boolean {
  if (!iso) return false
  return new Date(iso) < TODAY
}

interface TeamGroup {
  name: string
  matches: ClientMatch[]
  pendingCount: number
}

function groupByTeamMember(matches: ClientMatch[]): TeamGroup[] {
  const map = new Map<string, ClientMatch[]>()
  for (const m of matches) {
    const existing = map.get(m.assignedTo) ?? []
    existing.push(m)
    map.set(m.assignedTo, existing)
  }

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
  const activeMatches = matches.filter((m) => m.status !== 'completada' && m.status !== 'descartada')
  const groups = groupByTeamMember(activeMatches)

  if (groups.length === 0) {
    return (
      <EmptyState title="No hay acciones pendientes para el equipo">
        Cuando una novedad del BOE afecte a tus clientes, la tarea aparecerá aquí, asignada a quien corresponda.
      </EmptyState>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {groups.map((group) => (
        <Card
          key={group.name || 'unassigned'}
          title={group.name || 'Sin asignar'}
          headingLevel={3}
          headerAside={
            <Badge mono>{group.pendingCount} {group.pendingCount === 1 ? 'pendiente' : 'pendientes'}</Badge>
          }
          flush
        >
          <ul className="m-0 flex list-none flex-col p-0">
            {group.matches.map((match) => {
              const overdue = isOverdue(match.deadline)
              return (
                <li key={match.id} className="border-t border-rule first:border-t-0">
                  <Link
                    href={`/matches?match=${encodeURIComponent(match.id)}`}
                    className="block px-4 py-3 transition-colors hover:bg-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-medium leading-snug text-ink">{match.clientName}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">{match.regulatoryTitle}</p>
                      </div>
                      <PriorityTag priority={match.priority} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-2">{match.requiredAction}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className={`font-mono text-xs ${overdue ? 'font-semibold text-accent' : 'text-muted'}`}>
                        {!match.deadline ? 'Sin plazo' : `${overdue ? 'Vencido el' : 'Vence'} ${formatDeadline(match.deadline)}`}
                      </span>
                      <StatusPill status={match.status} />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
    </div>
  )
}
