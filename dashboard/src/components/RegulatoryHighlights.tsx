'use client'

import { useState } from 'react'
import type { RegulatoryItem, Priority } from '@/lib/mock-data'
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
        <h2 className="text-lg font-semibold text-slate-900">Normativa destacada</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
          {highlights.length} relevantes de {items.length}
        </span>
      </div>

      {/* Highlight cards */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No hay disposiciones normativas disponibles.</p>
        </div>
      ) : highlights.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No hay disposiciones de alta o media prioridad hoy.</p>
        </div>
      ) : (
      <div className="grid gap-4 sm:grid-cols-2">
        {highlights.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            {/* Header: section + department + priority */}
            <div className="mb-2 flex items-center gap-2">
              <SectionBadge section={item.section} />
              <span className="text-xs text-slate-500">{item.department}</span>
              <span className="ml-auto">
                <PriorityBadge priority={item.priority} />
              </span>
            </div>

            {/* Title */}
            <h3 className="mb-2 text-sm font-semibold leading-snug text-slate-900 line-clamp-2">
              {item.title}
            </h3>

            {/* AI Summary */}
            <p className="mb-3 text-xs leading-relaxed text-slate-600">
              {item.aiSummary}
            </p>

            {/* Footer: dates + sectors */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {item.effectiveDate && (
                <span className="text-slate-500">
                  Vigente: {formatDate(item.effectiveDate)}
                </span>
              )}
              {item.deadline && (
                <span className="font-medium text-amber-600">
                  Plazo: {formatDate(item.deadline)}
                </span>
              )}
              {item.affectedSectors.length > 0 && (
                <div className="flex gap-1 ml-auto">
                  {item.affectedSectors.slice(0, 3).map((sector) => (
                    <span
                      key={sector}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500"
                    >
                      CNAE {sector}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* BOE reference */}
            <p className="mt-2 font-mono text-xs text-[#4a35c4]">{item.boeRef}</p>
          </div>
        ))}
      </div>
      )}

      {/* Expand toggle for remaining items */}
      {otherItems.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setShowAll(!showAll)}
            aria-expanded={showAll}
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
          >
            {showAll
              ? 'Ocultar otras disposiciones'
              : `Ver todas las disposiciones (+${otherItems.length} más)`}
          </button>

          {showAll && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left">
                      <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Referencia</th>
                      <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Sec.</th>
                      <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Departamento</th>
                      <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Título</th>
                      <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Prioridad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {otherItems.map((item) => (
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
