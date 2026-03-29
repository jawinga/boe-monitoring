import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { fetchRegulatoryItems } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'
import type { RegulatoryItem } from '@/lib/mock-data'

const SECTION_STYLES: Record<string, { bg: string; text: string }> = {
  I:   { bg: '#1E40AF', text: '#ffffff' },
  II:  { bg: '#dbeafe', text: '#1e40af' },
  III: { bg: '#f5f5f4', text: '#6b7280' },
}

function SectionBadge({ section, label }: { section: string; label?: string }) {
  const s = SECTION_STYLES[section] ?? SECTION_STYLES['III']
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      {label ? `Secc. ${section} — ${label}` : section}
    </span>
  )
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function RegulatoryCard({ item }: { item: RegulatoryItem }) {
  return (
    <div
      className="rounded-xl p-6 transition-shadow duration-200 hover:shadow-md cursor-default"
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e5e5',
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
      }}
    >
      {/* Header row */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SectionBadge section={item.section} />
        <span className="font-mono text-xs" style={{ color: '#1E40AF' }}>{item.boeRef}</span>
        <span className="ml-auto flex-shrink-0">
          <PriorityBadge priority={item.priority} />
        </span>
      </div>

      {/* Department */}
      <p className="mb-1 text-xs font-medium uppercase tracking-wide" style={{ color: '#9ca3af' }}>
        {item.department}
      </p>

      {/* Title */}
      <h3 className="mb-3 text-sm font-semibold" style={{ color: '#1a1a1a', lineHeight: 1.4 }}>
        {item.title}
      </h3>

      {/* AI Summary */}
      <p className="mb-4 text-sm leading-relaxed" style={{ color: '#6b7280', lineHeight: 1.65 }}>
        {item.aiSummary}
      </p>

      {/* Meta footer */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" style={{ borderTop: '1px solid #f5f5f4', paddingTop: '12px' }}>
        <div className="flex items-center gap-1.5">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ color: '#9ca3af' }}>
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span style={{ color: '#9ca3af' }}>Publicado:</span>
          <span style={{ color: '#6b7280' }}>{formatDate(item.publicationDate)}</span>
        </div>

        {item.effectiveDate && (
          <div className="flex items-center gap-1.5">
            <span style={{ color: '#9ca3af' }}>Vigente:</span>
            <span style={{ color: '#6b7280' }}>{formatDate(item.effectiveDate)}</span>
          </div>
        )}

        {item.deadline && (
          <div className="flex items-center gap-1.5">
            <span style={{ color: '#9ca3af' }}>Plazo:</span>
            <span className="font-semibold" style={{ color: '#d97706' }}>{formatDate(item.deadline)}</span>
          </div>
        )}

        {item.affectedSectors.length > 0 && (
          <div className="flex items-center gap-1.5 ml-auto">
            <span style={{ color: '#9ca3af' }}>Sectores:</span>
            <div className="flex gap-1">
              {item.affectedSectors.slice(0, 4).map((s) => (
                <span
                  key={s}
                  className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                  style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
                >
                  {s}
                </span>
              ))}
              {item.affectedSectors.length > 4 && (
                <span className="text-[10px]" style={{ color: '#9ca3af' }}>
                  +{item.affectedSectors.length - 4}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default async function RegulatoryPage() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const items = await fetchRegulatoryItems()

  const highPriority = items.filter((i) => i.priority === 'alta')
  const medPriority  = items.filter((i) => i.priority === 'media')
  const lowPriority  = items.filter((i) => i.priority === 'baja' || i.priority === 'informativa')

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Page header */}
        <header className="mb-8">
          <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            Normativa publicada
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
            {items.length} disposiciones · Actualizado hoy a las 07:50
          </p>
        </header>

        {/* Summary pills */}
        <div className="mb-8 flex flex-wrap gap-3">
          {[
            { label: 'Alta prioridad',  count: highPriority.length, bg: '#fef3c7', text: '#92400e' },
            { label: 'Media prioridad', count: medPriority.length,  bg: '#dbeafe', text: '#1e40af' },
            { label: 'Baja / Info',     count: lowPriority.length,  bg: '#f5f5f4', text: '#6b7280' },
          ].map(({ label, count, bg, text }) => (
            <div
              key={label}
              className="flex items-center gap-2 rounded-full px-4 py-1.5"
              style={{ backgroundColor: bg }}
            >
              <span className="text-lg font-bold" style={{ color: text, lineHeight: 1 }}>{count}</span>
              <span className="text-sm font-medium" style={{ color: text }}>{label}</span>
            </div>
          ))}
        </div>

        {items.length === 0 ? (
          <div
            className="rounded-xl p-12 text-center"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
          >
            <p className="text-sm" style={{ color: '#9ca3af' }}>No hay disposiciones publicadas hoy.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {highPriority.length > 0 && (
              <section>
                <h2 className="mb-4 text-base font-semibold flex items-center gap-2" style={{ color: '#1a1a1a' }}>
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: '#f59e0b' }}
                    aria-hidden="true"
                  />
                  Alta prioridad
                </h2>
                <div className="space-y-4">
                  {highPriority.map((item) => <RegulatoryCard key={item.id} item={item} />)}
                </div>
              </section>
            )}

            {medPriority.length > 0 && (
              <section>
                <h2 className="mb-4 text-base font-semibold flex items-center gap-2" style={{ color: '#1a1a1a' }}>
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: '#1E40AF' }}
                    aria-hidden="true"
                  />
                  Media prioridad
                </h2>
                <div className="space-y-4">
                  {medPriority.map((item) => <RegulatoryCard key={item.id} item={item} />)}
                </div>
              </section>
            )}

            {lowPriority.length > 0 && (
              <section>
                <h2 className="mb-4 text-base font-semibold flex items-center gap-2" style={{ color: '#1a1a1a' }}>
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: '#9ca3af' }}
                    aria-hidden="true"
                  />
                  Baja prioridad / Informativa
                </h2>
                <div className="space-y-4">
                  {lowPriority.map((item) => <RegulatoryCard key={item.id} item={item} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
