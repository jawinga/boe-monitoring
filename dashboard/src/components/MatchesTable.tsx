import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const STATUS_CLASSES: Record<ClientMatch['status'], string> = {
  pendiente:   'bg-amber-100 text-amber-700',
  en_curso:    'bg-indigo-100 text-indigo-700',
  completada:  'bg-green-100 text-green-700',
  descartada:  'bg-slate-100 text-slate-500',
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
  if (!iso) return <span className="text-slate-400">—</span>

  const date = new Date(iso)
  const isOverdue = date < TODAY
  const label = date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <span className={`whitespace-nowrap font-medium ${isOverdue ? 'text-red-600' : 'text-slate-700'}`}>
      {isOverdue && <span className="mr-1">⚠</span>}
      {label}
    </span>
  )
}

export default function MatchesTable({ matches }: { matches: ClientMatch[] }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Acciones para clientes</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
          {matches.length} coincidencias
        </span>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No hay coincidencias registradas.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">CIF</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Normativa</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Acción requerida</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Vencimiento</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Prioridad</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Responsable</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((match) => (
                  <tr key={match.id} className="hover:bg-slate-50 transition-colors">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {match.clientName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      {match.clientCIF}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#4a35c4] font-medium">
                      {match.regulatoryTitle}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <span className="line-clamp-2 text-slate-700" title={match.requiredAction}>
                        {match.requiredAction}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <DeadlineCell iso={match.deadline} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={match.priority} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{match.assignedTo}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLASSES[match.status]}`}>
                        {STATUS_LABELS[match.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
