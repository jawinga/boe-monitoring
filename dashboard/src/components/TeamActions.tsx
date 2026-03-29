import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

const STATUS_STYLES: Record<ClientMatch['status'], { bg: string; text: string }> = {
  pendiente:  { bg: '#fef3c7', text: '#92400e' },
  en_curso:   { bg: '#dbeafe', text: '#1e40af' },
  completada: { bg: '#d1fae5', text: '#065f46' },
  descartada: { bg: '#f5f5f4', text: '#6b7280' },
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
        const aDate = a.deadline ? new Date(a.deadline).getTime() : Infinity
        const bDate = b.deadline ? new Date(b.deadline).getTime() : Infinity
        return aDate - bDate
      }),
      pendingCount: items.filter((m) => m.status === 'pendiente').length,
    }))
    .sort((a, b) => b.pendingCount - a.pendingCount)
}

function getInitials(name: string): string {
  return name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

export default function TeamActions({ matches }: { matches: ClientMatch[] }) {
  const activeMatches = matches.filter((m) => m.status !== 'completada' && m.status !== 'descartada')
  const groups = groupByTeamMember(activeMatches)

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold" style={{ color: '#1a1a1a' }}>Acciones por equipo</h2>
        <span
          className="rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
        >
          {activeMatches.length} activas
        </span>
      </div>

      {groups.length === 0 ? (
        <div
          className="rounded-xl p-8 text-center"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
        >
          <p className="text-sm" style={{ color: '#6b7280' }}>No hay acciones pendientes para el equipo.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.name}>
              {/* Team member header */}
              <div className="mb-3 flex items-center gap-3">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white select-none"
                  style={{ backgroundColor: '#1E40AF' }}
                  aria-hidden="true"
                >
                  {getInitials(group.name)}
                </div>
                <div>
                  <span className="text-sm font-semibold" style={{ color: '#1a1a1a' }}>{group.name}</span>
                  <span className="ml-2 text-xs" style={{ color: '#9ca3af' }}>
                    {group.pendingCount} {group.pendingCount === 1 ? 'pendiente' : 'pendientes'}
                  </span>
                </div>
              </div>

              {/* Action cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.matches.map((match) => {
                  const overdue = isOverdue(match.deadline)
                  const statusStyle = STATUS_STYLES[match.status]
                  return (
                    <div
                      key={match.id}
                      className="rounded-xl p-4 transition-shadow duration-200 hover:shadow-md cursor-default"
                      style={{
                        backgroundColor: '#ffffff',
                        border: `1px solid ${overdue ? '#fecaca' : '#e5e5e5'}`,
                        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
                      }}
                    >
                      {/* Card header: client + priority */}
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate" style={{ color: '#1a1a1a' }}>
                            {match.clientName}
                          </p>
                          <p className="text-xs font-medium truncate mt-0.5" style={{ color: '#1E40AF' }}>
                            {match.regulatoryTitle}
                          </p>
                        </div>
                        <PriorityBadge priority={match.priority} />
                      </div>

                      {/* Action */}
                      <p className="mb-3 text-xs leading-relaxed line-clamp-2" style={{ color: '#6b7280' }} title={match.requiredAction}>
                        {match.requiredAction}
                      </p>

                      {/* Footer: deadline + status */}
                      <div className="flex items-center justify-between gap-2">
                        {match.deadline ? (
                          <span className="text-xs font-medium" style={{ color: overdue ? '#ef4444' : '#6b7280' }}>
                            {overdue && (
                              <svg className="inline mr-1 -mt-0.5" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                              </svg>
                            )}
                            {formatDeadline(match.deadline)}
                          </span>
                        ) : (
                          <span className="text-xs" style={{ color: '#9ca3af' }}>Sin fecha</span>
                        )}
                        <span
                          className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                          style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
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
