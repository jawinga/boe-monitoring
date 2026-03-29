'use client'

import { useState } from 'react'
import type { RegulatoryItem, Priority } from '@/lib/mock-data'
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

function formatDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

const HIGHLIGHT_PRIORITIES: Priority[] = ['alta', 'media']

export default function RegulatoryHighlights({ items }: { items: RegulatoryItem[] }) {
  const [showAll, setShowAll] = useState(false)

  const highlights = items.filter((item) => HIGHLIGHT_PRIORITIES.includes(item.priority))
  const otherItems = items.filter((item) => !HIGHLIGHT_PRIORITIES.includes(item.priority))

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold" style={{ color: '#1a1a1a' }}>Normativa destacada</h2>
        <span
          className="rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
        >
          {highlights.length} relevantes de {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyState message="No hay disposiciones normativas disponibles." />
      ) : highlights.length === 0 ? (
        <EmptyState message="No hay disposiciones de alta o media prioridad hoy." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {highlights.map((item) => (
            <div
              key={item.id}
              className="rounded-xl p-5 transition-shadow duration-200 hover:shadow-md cursor-default"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e5e5e5',
                boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
              }}
            >
              {/* Header */}
              <div className="mb-2 flex items-center gap-2">
                <SectionBadge section={item.section} />
                <span className="text-xs truncate" style={{ color: '#9ca3af' }}>{item.department}</span>
                <span className="ml-auto flex-shrink-0">
                  <PriorityBadge priority={item.priority} />
                </span>
              </div>

              {/* Title */}
              <h3
                className="mb-2 text-sm font-semibold line-clamp-2"
                style={{ color: '#1a1a1a', lineHeight: 1.4 }}
              >
                {item.title}
              </h3>

              {/* AI Summary */}
              <p className="mb-3 text-xs leading-relaxed" style={{ color: '#6b7280' }}>
                {item.aiSummary}
              </p>

              {/* Footer */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {item.effectiveDate && (
                  <span style={{ color: '#9ca3af' }}>Vigente: {formatDate(item.effectiveDate)}</span>
                )}
                {item.deadline && (
                  <span className="font-medium" style={{ color: '#d97706' }}>
                    Plazo: {formatDate(item.deadline)}
                  </span>
                )}
                {item.affectedSectors.length > 0 && (
                  <div className="flex gap-1 ml-auto">
                    {item.affectedSectors.slice(0, 3).map((sector) => (
                      <span
                        key={sector}
                        className="rounded px-1.5 py-0.5"
                        style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
                      >
                        CNAE {sector}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* BOE ref */}
              <p className="mt-2 font-mono text-xs" style={{ color: '#1E40AF' }}>{item.boeRef}</p>
            </div>
          ))}
        </div>
      )}

      {/* Expand toggle */}
      {otherItems.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setShowAll(!showAll)}
            aria-expanded={showAll}
            className="w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e5e5e5',
              color: '#6b7280',
              boxShadow: '0 1px 2px 0 rgba(0,0,0,0.04)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f5f5f4' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff' }}
          >
            {showAll
              ? 'Ocultar otras disposiciones'
              : `Ver todas las disposiciones (+${otherItems.length} más)`}
          </button>

          {showAll && (
            <div
              className="mt-3 overflow-hidden rounded-xl"
              style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e5e5e5', backgroundColor: '#fafafa' }}>
                      {['Referencia', 'Sec.', 'Departamento', 'Título', 'Prioridad'].map((h) => (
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
                    {otherItems.map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors"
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
                          <span className="line-clamp-2 text-sm" style={{ color: '#1a1a1a' }} title={item.title}>
                            {item.title}
                          </span>
                        </td>
                        <td className="px-4 py-3"><PriorityBadge priority={item.priority} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div
      className="rounded-xl p-8 text-center"
      style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)' }}
    >
      <p className="text-sm" style={{ color: '#6b7280' }}>{message}</p>
    </div>
  )
}
