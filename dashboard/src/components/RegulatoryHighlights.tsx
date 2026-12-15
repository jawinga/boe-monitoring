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
        <div className="rounded-[2rem] bg-sand p-8 text-center">
          <p className="text-base font-bold text-text-secondary">Hoy no hay disposiciones disponibles.</p>
        </div>
      ) : highlights.length === 0 ? (
        <div className="rounded-[2rem] bg-sand p-8 text-center">
          <p className="text-base font-bold text-text-secondary">Hoy no hay disposiciones destacadas.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {highlights.map((item) => (
            <article key={item.id} className="rounded-[2rem] bg-bg-elevated p-6 shadow-warm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="truncate rounded-full bg-sand px-3 py-1 text-xs font-bold text-text-secondary">
                  Sección {item.section} · {item.department}
                </span>
                <PriorityBadge priority={item.priority} />
              </div>

              <h3 className="mb-3 font-display text-2xl font-extrabold leading-tight">{item.title}</h3>

              <p className="mb-4 rounded-2xl bg-butter p-4 text-sm leading-relaxed text-text-primary">{item.aiSummary}</p>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-bg-primary p-3">
                  <dt className="text-xs font-bold text-text-muted">Entra en vigor</dt>
                  <dd className="font-extrabold">{item.effectiveDate ? formatDate(item.effectiveDate) : 'Inmediata'}</dd>
                </div>
                <div className="rounded-2xl bg-bg-primary p-3">
                  <dt className="text-xs font-bold text-text-muted">Plazo máximo</dt>
                  <dd className={`font-extrabold ${item.deadline ? 'text-accent-danger' : ''}`}>
                    {item.deadline ? formatDate(item.deadline) : 'Sin plazo'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-text-muted">{item.boeRef}</span>
                {boeUrl(item.boeRef) && (
                  <a
                    href={boeUrl(item.boeRef)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-terracotta px-4 py-1.5 text-sm font-bold text-white transition-colors hover:bg-terracotta-deep"
                  >
                    Ver en boe.es ↗
                  </a>
                )}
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
            className="w-full rounded-full bg-sand py-3 text-base font-bold text-text-primary transition-colors hover:bg-ochre cursor-pointer"
          >
            {showAll ? 'Ocultar el resto del BOE' : `Ver el resto del BOE (${otherItems.length})`}
          </button>

          {showAll && (
            <ul className="mt-4 flex flex-col gap-2 rounded-[2rem] bg-bg-elevated p-4">
              {otherItems.map((item) => (
                <li key={item.id} className="rounded-2xl bg-bg-primary px-4 py-3">
                  <div className="mb-1 flex items-start justify-between gap-2">
                    {boeUrl(item.boeRef) ? (
                      <a href={boeUrl(item.boeRef)!} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-terracotta-deep hover:underline">
                        {item.boeRef} ↗
                      </a>
                    ) : (
                      <span className="text-xs font-bold text-text-muted">{item.boeRef}</span>
                    )}
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <p className="line-clamp-2 text-sm">{item.title}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
