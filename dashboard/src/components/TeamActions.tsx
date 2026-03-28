import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

const STATUS_CLASSES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-amber-100 text-amber-700',
  en_curso:   'bg-indigo-100 text-indigo-700',
  completada: 'bg-green-100 text-green-700',
  descartada: 'bg-slate-100 text-slate-500',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

function formatDeadline(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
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
        // Sort: overdue first, then by deadline ascending, then no-deadline last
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

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Acciones por equipo</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
          {activeMatches.length} activas
        </span>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No hay acciones pendientes para el equipo.</p>
        </div>
      ) : (
      <div className="space-y-6">
        {groups.map((group) => (
          <div key={group.name}>
            {/* Team member header */}
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#4a35c4] text-xs font-bold text-white">
                {group.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
              </div>
              <div>
                <span className="text-sm font-semibold text-slate-900">{group.name}</span>
                <span className="ml-2 text-xs text-slate-500">
                  {group.pendingCount} {group.pendingCount === 1 ? 'pendiente' : 'pendientes'}
                </span>
              </div>
            </div>

            {/* Action cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.matches.map((match) => {
                const overdue = isOverdue(match.deadline)
                return (
                  <div
                    key={match.id}
                    className={`rounded-xl border bg-white p-4 shadow-sm transition-colors ${
                      overdue ? 'border-red-200' : 'border-slate-200'
                    }`}
                  >
                    {/* Card header: client + status */}
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{match.clientName}</p>
                        <p className="text-xs text-[#4a35c4] font-medium">{match.regulatoryTitle}</p>
                      </div>
                      <PriorityBadge priority={match.priority} />
                    </div>

                    {/* Action description */}
                    <p className="mb-3 line-clamp-2 text-xs text-slate-600" title={match.requiredAction}>
                      {match.requiredAction}
                    </p>

                    {/* Footer: deadline + status */}
                    <div className="flex items-center justify-between">
                      {match.deadline ? (
                        <span
                          className={`text-xs font-medium ${
                            overdue ? 'text-red-600' : 'text-slate-500'
                          }`}
                        >
                          {overdue && <span className="mr-1">!</span>}
                          {formatDeadline(match.deadline)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Sin fecha</span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLASSES[match.status]}`}
                      >
                        {STATUS_LABELS[match.status]}
                      </span>
                    </div>
                  </div>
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
