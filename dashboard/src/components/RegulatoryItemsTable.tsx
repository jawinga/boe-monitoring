import type { RegulatoryItem } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'

const SECTION_STYLES: Record<string, { bg: string; text: string }> = {
  I:   { bg: '#1E40AF', text: '#ffffff' },
  II:  { bg: '#dbeafe', text: '#1e40af' },
  III: { bg: '#f5f5f4', text: '#6b7280' },
}

function SectionBadge({ section }: { section: string }) {
  const s = SECTION_STYLES[section] ?? SECTION_STYLES['III']
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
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
        <h2 className="text-lg font-semibold" style={{ color: '#1a1a1a' }}>Normativa publicada hoy</h2>
        <span
          className="rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
        >
          {items.length} items
        </span>
      </div>

      {items.length === 0 ? (
        <div
          className="rounded-xl p-8 text-center"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
        >
          <p className="text-sm" style={{ color: '#6b7280' }}>No se han publicado disposiciones hoy.</p>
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
                  {['Referencia', 'Sec.', 'Departamento', 'Título', 'Prioridad', 'F. efectiva'].map((h) => (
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
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors cursor-default"
                    style={{ borderBottom: '1px solid #f5f5f4' }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fafafa' }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs" style={{ color: '#1E40AF' }}>
                      {item.boeRef}
                    </td>
                    <td className="px-4 py-3"><SectionBadge section={item.section} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs" style={{ color: '#6b7280' }}>{item.department}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <span className="line-clamp-2" style={{ color: '#1a1a1a' }} title={item.title}>
                        {item.title}
                      </span>
                    </td>
                    <td className="px-4 py-3"><PriorityBadge priority={item.priority} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs" style={{ color: '#6b7280' }}>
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
