import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'border-accent-warning text-accent-warning',
  en_curso:   'border-text-primary text-text-primary',
  completada: 'border-accent-success text-accent-success',
  descartada: 'border-border-light text-text-muted line-through',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

function formatDeadline(iso: string | null): string {
  if (!iso) return 'sin plazo'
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
      pendingCount: items.length,
    }))
    .sort((a, b) => b.pendingCount - a.pendingCount)
}

export default function TeamActions({ matches }: { matches: ClientMatch[] }) {
  const activeMatches = matches.filter((m) => m.status !== 'completada' && m.status !== 'descartada')
  const groups = groupByTeamMember(activeMatches)

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-text-primary">Acciones del equipo</h2>
        <span className="font-mono text-xs uppercase tracking-widest text-text-primary border border-border-heavy px-2 py-1">
          {activeMatches.length} {activeMatches.length === 1 ? 'acción abierta' : 'acciones abiertas'}
        </span>
      </div>

      {groups.length === 0 ? (
        <div className="border border-border-light p-8 text-center bg-bg-elevated">
          <p className="font-mono text-xs uppercase tracking-widest text-text-secondary">No hay acciones abiertas para el equipo.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 items-start">
          {groups.map((group) => (
            <div key={group.name || 'unassigned'} className="bg-bg-primary flex flex-col border border-border-heavy">
              {/* Team member header */}
              <div className="p-4 border-b border-border-heavy bg-bg-elevated flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-6 bg-text-primary"></div>
                  <span className="font-sans text-lg font-bold text-text-primary">{group.name || 'Sin asignar'}</span>
                </div>
                <span className="font-mono text-xs font-bold px-1.5 py-0.5 border border-border-light text-text-secondary">
                  {group.pendingCount}
                </span>
              </div>

              {/* Action list */}
              <div className="flex flex-col flex-1 divide-y divide-border-light">
                {group.matches.map((match) => {
                  const overdue = isOverdue(match.deadline)
                  return (
                    <Link
                      key={match.id}
                      href={`/matches?open=${encodeURIComponent(match.id)}`}
                      className="block p-4 bg-bg-elevated hover:bg-bg-secondary transition-colors group focus-visible:outline-2 focus-visible:outline-text-primary"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="pr-4">
                          <p className="font-serif text-lg font-bold text-text-primary leading-tight">
                            {match.clientName}
                          </p>
                          <p className="font-sans text-xs font-medium text-text-secondary mt-1 line-clamp-1">
                            {match.regulatoryTitle}
                          </p>
                        </div>
                        <PriorityBadge priority={match.priority} />
                      </div>

                      <p className="mb-4 font-sans text-sm text-text-primary line-clamp-2">
                        {match.requiredAction}
                      </p>

                      <div className="flex items-center justify-between pt-3 border-t border-dashed border-border-light mt-auto">
                        <span className={`font-mono text-[10px] uppercase tracking-widest ${overdue ? 'text-accent-danger font-bold' : 'text-text-secondary'}`}>
                          {overdue ? 'Vencida el ' : 'Vence '}{formatDeadline(match.deadline)}
                        </span>
                        <span className={`font-mono text-[10px] uppercase tracking-widest px-1.5 py-0.5 border ${STATUS_STYLES[match.status]}`}>
                          {STATUS_LABELS[match.status]}
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
