import type { ClientMatch } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:   'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso:    'bg-text-primary text-bg-elevated border-text-primary',
  completada:  'bg-bg-elevated text-text-primary border-border-heavy',
  descartada:  'bg-transparent text-text-muted border-border-light border-dashed',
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
  if (!iso) return <span className="text-text-muted italic block text-center min-w-[60px]">—</span>

  const date = new Date(iso)
  const isOverdue = date < TODAY
  const label = date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: '2-digit' })

  return (
    <span
      className={`font-mono text-xs whitespace-nowrap px-2 py-0.5 border inline-block min-w-[70px] text-center ${isOverdue ? 'text-accent-danger font-bold border-accent-danger bg-accent-danger-bg' : 'text-text-primary border-transparent'}`}
    >
      {isOverdue && <span className="mr-1">!</span>}
      {label}
    </span>
  )
}

export default function MatchesTable({ matches }: { matches: ClientMatch[] }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between border-b-2 border-border-heavy pb-4">
        <h2 className="font-serif text-3xl font-bold tracking-tight text-text-primary uppercase">Registro de Acciones</h2>
        <span className="font-mono text-[10px] uppercase font-bold text-text-primary border border-border-heavy px-2 py-1">
          {matches.length} COINCIDENCIAS
        </span>
      </div>

      {matches.length === 0 ? (
        <div className="border border-dashed border-border-heavy bg-bg-elevated p-12 text-center">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary">EL REGISTRO ESTÁ VACÍO</p>
        </div>
      ) : (
        <div className="overflow-x-auto border-2 border-border-heavy bg-bg-elevated">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-border-heavy bg-bg-primary">
                {['Entidad', 'CIF', 'Normativa Activa', 'Requerimiento', 'Plazo', 'Pri.', 'Rsp.', 'Est.'].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary border-r border-border-light last:border-0"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light bg-bg-elevated">
              {matches.map((match) => {
                const statusStyle = STATUS_STYLES[match.status]
                return (
                  <tr
                    key={match.id}
                    className="transition-colors hover:bg-bg-secondary group"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-serif text-lg font-bold text-text-primary leading-none border-r border-border-light">
                      {match.clientName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-text-secondary border-r border-border-light">
                      {match.clientCIF}
                    </td>
                    <td className="px-4 py-3 font-sans text-xs font-bold text-text-primary max-w-xs truncate border-r border-border-light" title={match.regulatoryTitle}>
                      {match.regulatoryTitle}
                    </td>
                    <td className="px-4 py-3 max-w-[200px] border-r border-border-light">
                      <span className="line-clamp-2 font-sans text-xs text-text-secondary leading-relaxed" title={match.requiredAction}>
                        {match.requiredAction}
                      </span>
                    </td>
                    <td className="px-4 py-3 border-r border-border-light text-center">
                      <DeadlineCell iso={match.deadline} />
                    </td>
                    <td className="px-4 py-3 border-r border-border-light text-center"><PriorityBadge priority={match.priority} /></td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-text-secondary uppercase border-r border-border-light text-center">
                      {match.assignedTo.split(' ')[0]} {/* Shorten name for table */}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block font-mono text-[9px] uppercase font-bold tracking-widest px-1.5 py-0.5 border min-w-[50px] ${statusStyle}`}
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
      )}
    </section>
  )
}
