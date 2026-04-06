import type { RegulatoryItem } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const SECTION_STYLES: Record<string, string> = {
  I:   'border-text-primary font-bold text-text-primary',
  II:  'border-border-heavy text-text-primary',
  III: 'border-border-light text-text-secondary',
}

function SectionBadge({ section }: { section: string }) {
  const s = SECTION_STYLES[section] ?? SECTION_STYLES['III']
  return (
    <span
      className={`inline-flex items-center font-mono text-[10px] border px-1 ${s}`}
    >
      SR.{section}
    </span>
  )
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function RegulatoryItemsTable({ items }: { items: RegulatoryItem[] }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between border-b-2 border-border-heavy pb-4">
        <h2 className="font-serif text-3xl font-bold tracking-tight text-text-primary uppercase">Edición de Hoy</h2>
        <span className="font-mono text-[10px] uppercase font-bold text-text-primary border border-border-heavy px-2 py-1">
          {items.length} DISPOSICIONES
        </span>
      </div>

      {items.length === 0 ? (
        <div className="border border-dashed border-border-heavy bg-bg-elevated p-12 text-center">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary">SIN PUBLICACIONES PENDIENTES</p>
        </div>
      ) : (
        <div className="overflow-x-auto border-2 border-border-heavy bg-bg-elevated">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-border-heavy bg-bg-primary">
                {['Ref.', 'Sc.', 'Ministerio', 'Sumario Legislativo', 'Prio.', 'Entrada en vigor'].map((h) => (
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
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-bg-secondary group"
                >
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-bold text-text-primary border-r border-border-light border-l-[3px] border-l-transparent hover:border-l-text-primary cursor-default">
                    {item.boeRef}
                  </td>
                  <td className="px-4 py-4 border-r border-border-light text-center"><SectionBadge section={item.section} /></td>
                  <td className="px-4 py-4 font-sans text-xs uppercase tracking-wide text-text-secondary border-r border-border-light max-w-[120px] truncate" title={item.department}>
                    {item.department.replace('Ministerio de ', 'M. ')} {/* Abbreviate */}
                  </td>
                  <td className="px-4 py-4 max-w-md border-r border-border-light">
                    <span className="line-clamp-2 font-serif text-lg font-bold leading-tight text-text-primary" title={item.title}>
                      {item.title}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-r border-border-light text-center"><PriorityBadge priority={item.priority} /></td>
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-text-primary font-bold text-center">
                    {formatDate(item.effectiveDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
