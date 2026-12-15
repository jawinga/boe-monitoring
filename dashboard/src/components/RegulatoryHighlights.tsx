'use client'

import { useState } from 'react'
import type { RegulatoryItem, Priority } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'
import { boeUrl } from '@/lib/boe'

function formatDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const HIGHLIGHT_PRIORITIES: Priority[] = ['alta', 'media']

export default function RegulatoryHighlights({ items }: { items: RegulatoryItem[] }) {
  const [showAll, setShowAll] = useState(false)

  const highlights = items.filter((item) => HIGHLIGHT_PRIORITIES.includes(item.priority))
  const otherItems = items.filter((item) => !HIGHLIGHT_PRIORITIES.includes(item.priority))

  return (
    <section>
      {items.length === 0 ? (
        <div className="portal-card p-6 text-center">
          <p className="text-text-secondary">No hay disposiciones normativas disponibles.</p>
        </div>
      ) : highlights.length === 0 ? (
        <div className="portal-card p-6 text-center">
          <p className="text-text-secondary">No hay disposiciones destacadas hoy.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {highlights.map((item) => (
            <article key={item.id} className="portal-card p-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="truncate text-sm font-bold text-text-secondary">
                  Sección {item.section} · {item.department}
                </p>
                <PriorityBadge priority={item.priority} />
              </div>

              <h3 className="mb-3 text-lg font-extrabold leading-snug">{item.title}</h3>

              <p className="mb-4 rounded-2xl bg-bg-primary px-4 py-3 text-[0.95rem] leading-relaxed text-text-secondary">
                {item.aiSummary}
              </p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-bg-primary px-4 py-2">
                  <p className="text-text-muted">Vigente desde</p>
                  <p className="font-bold">{item.effectiveDate ? formatDate(item.effectiveDate) : 'Inmediata'}</p>
                </div>
                <div className="rounded-2xl bg-bg-primary px-4 py-2">
                  <p className="text-text-muted">Plazo máximo</p>
                  <p className={`font-bold ${item.deadline ? 'text-accent-warning' : ''}`}>
                    {item.deadline ? formatDate(item.deadline) : 'Sin plazo'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="rounded-full bg-bg-secondary px-3 py-0.5 font-bold text-text-secondary">{item.boeRef}</span>
                {boeUrl(item.boeRef) && (
                  <a
                    href={boeUrl(item.boeRef)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-brand hover:text-brand-deep"
                  >
                    Ver en BOE ↗
                  </a>
                )}
                {item.affectedSectors.slice(0, 2).map((sector) => (
                  <span key={sector} className="rounded-full bg-brand-soft px-3 py-0.5 font-bold text-brand-deep">
                    CNAE {sector}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {otherItems.length > 0 && (
        <div className="mt-6">
          <button
            onClick={() => setShowAll(!showAll)}
            aria-expanded={showAll}
            className="w-full rounded-full bg-bg-secondary py-3 font-bold text-text-primary transition-colors hover:bg-brand hover:text-white"
          >
            {showAll ? 'Ocultar resto del BOE' : `Ver el resto del BOE (${otherItems.length})`}
          </button>

          {showAll && (
            <div className="portal-card mt-4 p-5">
              <ul className="flex flex-col divide-y divide-border-light">
                {otherItems.map((item) => (
                  <li key={item.id} className="py-3">
                    <div className="mb-1 flex items-start justify-between gap-3">
                      <span className="text-sm font-bold text-text-secondary">
                        {boeUrl(item.boeRef) ? (
                          <a href={boeUrl(item.boeRef)!} target="_blank" rel="noopener noreferrer" className="text-brand hover:text-brand-deep">
                            {item.boeRef} ↗
                          </a>
                        ) : item.boeRef}
                      </span>
                      <PriorityBadge priority={item.priority} />
                    </div>
                    <p className="line-clamp-2 text-[0.95rem]">{item.title}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
