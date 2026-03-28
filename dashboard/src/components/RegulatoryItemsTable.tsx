import type { RegulatoryItem } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const SECTION_CLASSES: Record<string, string> = {
  I:   'bg-[#4a35c4] text-white',
  II:  'bg-indigo-200 text-indigo-800',
  III: 'bg-slate-200 text-slate-700',
}

function SectionBadge({ section }: { section: string }) {
  const cls = SECTION_CLASSES[section] ?? 'bg-slate-200 text-slate-700'
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${cls}`}>
      {section}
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
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Normativa publicada hoy</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
          {items.length} items
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No se han publicado disposiciones hoy.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Referencia</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Sec.</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Departamento</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Título</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Prioridad</th>
                  <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">F. efectiva</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#4a35c4]">
                      {item.boeRef}
                    </td>
                    <td className="px-4 py-3">
                      <SectionBadge section={item.section} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{item.department}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <span className="line-clamp-2 text-slate-800" title={item.title}>
                        {item.title}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {formatDate(item.effectiveDate)}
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
