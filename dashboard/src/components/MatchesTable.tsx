import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const STATUS_STYLES: Record<ClientMatch['status'], { bg: string; text: string }> = {
  pendiente:   { bg: '#fef3c7', text: '#92400e' },
  en_curso:    { bg: '#dbeafe', text: '#1e40af' },
  completada:  { bg: '#d1fae5', text: '#065f46' },
  descartada:  { bg: '#f5f5f4', text: '#6b7280' },
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:   'Pendiente',
  en_curso:    'En curso',
  completada:  'Completada',
  descartada:  'Descartada',
}

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function DeadlineCell({ iso }: { iso: string | null }) {
  if (!iso) return <span style={{ color: '#9ca3af' }}>—</span>

  const date = new Date(iso)
  const isOverdue = date < TODAY
  const label = date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <span
      className="whitespace-nowrap text-xs font-medium"
      style={{ color: isOverdue ? '#ef4444' : '#374151' }}
    >
      {isOverdue && (
        <svg
          className="inline mr-1 -mt-0.5"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          aria-label="Vencido"
        >
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      )}
      {label}
    </span>
  )
}

export default function MatchesTable({ matches }: { matches: ClientMatch[] }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold" style={{ color: '#1a1a1a' }}>Acciones para clientes</h2>
        <span
          className="rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
        >
          {matches.length} coincidencias
        </span>
      </div>

      {matches.length === 0 ? (
        <div
          className="rounded-xl p-8 text-center"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
        >
          <p className="text-sm" style={{ color: '#6b7280' }}>No hay coincidencias registradas.</p>
        </div>
      ) : (
        <div
          className="overflow-hidden rounded-xl"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid #e5e5e5', backgroundColor: '#fafafa' }}>
                  {['Cliente', 'CIF', 'Normativa', 'Acción requerida', 'Vencimiento', 'Prioridad', 'Responsable', 'Estado'].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide"
                      style={{ color: '#9ca3af' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matches.map((match) => {
                  const statusStyle = STATUS_STYLES[match.status]
                  return (
                    <tr
                      key={match.id}
                      className="transition-colors cursor-default"
                      style={{ borderBottom: '1px solid #f5f5f4' }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fafafa' }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-sm" style={{ color: '#1a1a1a' }}>
                        {match.clientName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs" style={{ color: '#9ca3af' }}>
                        {match.clientCIF}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium" style={{ color: '#1E40AF' }}>
                        {match.regulatoryTitle}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <span className="line-clamp-2 text-sm" style={{ color: '#374151' }} title={match.requiredAction}>
                          {match.requiredAction}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <DeadlineCell iso={match.deadline} />
                      </td>
                      <td className="px-4 py-3"><PriorityBadge priority={match.priority} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm" style={{ color: '#6b7280' }}>
                        {match.assignedTo}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                          style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
                        >
                          {STATUS_LABELS[match.status]}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
