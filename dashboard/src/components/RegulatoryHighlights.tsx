'use client'

import { useState } from 'react'
import type { RegulatoryItem, Priority } from '@/lib/mock-data'
import PriorityBadge from './PriorityBadge'
import { boeUrl } from '@/lib/labels'

function formatDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const HIGHLIGHT_PRIORITIES: Priority[] = ['alta', 'media']

export default function RegulatoryHighlights({ items }: { items: RegulatoryItem[] }) {
  const [showAll, setShowAll] = useState(false)
  const [showAllHighlights, setShowAllHighlights] = useState(false)

  const highlights = items.filter((item) => HIGHLIGHT_PRIORITIES.includes(item.priority))
  const otherItems = items.filter((item) => !HIGHLIGHT_PRIORITIES.includes(item.priority))

  return (
    <section>
      {items.length === 0 ? (
        <div className="border border-border-heavy p-6 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-text-secondary">No hay disposiciones publicadas para hoy.</p>
        </div>
      ) : highlights.length === 0 ? (
        <div className="border border-border-heavy p-6 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-text-secondary">No hay disposiciones destacadas hoy.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {highlights.slice(0, showAllHighlights ? undefined : 3).map((item, index, shown) => (
            <article
              key={item.id}
              className={`pb-6 ${index !== shown.length - 1 ? 'border-b border-border-heavy' : ''}`}
            >
              {/* Header */}
              <div className="mb-3 flex items-center justify-between border-b border-border-heavy pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-text-primary px-1 border border-text-primary">
                    {item.section}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-text-secondary truncate max-w-[150px]">
                    {item.department}
                  </span>
                </div>
                <PriorityBadge priority={item.priority} />
              </div>

              {/* Title */}
              <h3 className="mb-3 font-serif text-2xl font-bold leading-tight text-text-primary tracking-tight">
                {item.title}
              </h3>

              {/* AI Summary */}
              <div className="mb-4 text-sm font-sans text-text-secondary leading-relaxed border-l-2 border-border-heavy pl-4 italic">
                {item.aiSummary}
              </div>

              {/* Info grid */}
              <div className="grid grid-cols-2 gap-px bg-border-light border border-border-light text-[10px] font-mono uppercase tracking-widest">
                <div className="bg-bg-elevated p-2">
                  <p className="text-text-muted mb-0.5">Vigente desde</p>
                  <p className="text-text-primary font-bold">{item.effectiveDate ? formatDate(item.effectiveDate) : 'Inmediata'}</p>
                </div>
                <div className="bg-bg-elevated p-2">
                  <p className="text-text-muted mb-0.5">Plazo máximo</p>
                  <p className={`${item.deadline ? 'text-accent-warning font-bold' : 'text-text-primary font-bold'}`}>
                    {item.deadline ? formatDate(item.deadline) : 'Sin plazo'}
                  </p>
                </div>
              </div>

              {/* Info Bottom */}
              <div className="mt-3 flex items-center justify-between">
                {boeUrl(item.boeRef) ? (
                  <a
                    href={boeUrl(item.boeRef)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] bg-bg-elevated text-text-primary border border-border-heavy px-1 hover:bg-text-primary hover:text-bg-elevated"
                  >
                    {item.boeRef} · Ver en boe.es ↗
                  </a>
                ) : (
                  <p className="font-mono text-[10px] bg-bg-elevated text-text-primary border border-border-heavy px-1">{item.boeRef}</p>
                )}
                {item.affectedSectors.length > 0 && (
                  <div className="flex gap-1 overflow-hidden ml-4 justify-end">
                    {item.affectedSectors.slice(0, 2).map((sector) => (
                      <span key={sector} className="font-mono text-[9px] border border-border-light px-1 text-text-secondary">
                        CNAE {sector}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {highlights.length > 3 && (
        <button
          onClick={() => setShowAllHighlights(!showAllHighlights)}
          aria-expanded={showAllHighlights}
          className="mt-2 font-mono text-xs font-bold uppercase tracking-widest underline cursor-pointer"
        >
          {showAllHighlights ? 'Ver menos titulares' : `Ver los ${highlights.length} titulares`}
        </button>
      )}

      {/* Expand toggle */}
      {otherItems.length > 0 && (
        <div className="mt-8 border-t-[3px] border-border-heavy pt-4">
          <button
            onClick={() => setShowAll(!showAll)}
            aria-expanded={showAll}
            className="w-full font-mono text-xs font-bold uppercase tracking-widest text-text-primary border border-text-primary py-3 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
          >
            {showAll
              ? 'Ocultar resto del BOE'
              : `Ver el resto del BOE (${otherItems.length})`}
          </button>

          {showAll && (
            <div className="mt-4 border border-border-heavy border-t-0 p-4 bg-bg-elevated">
              <ul className="divide-y divide-border-light flex flex-col">
                {otherItems.map((item) => (
                  <li key={item.id} className="py-3 group">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-mono text-[10px] uppercase text-text-secondary group-hover:text-text-primary">{item.boeRef}</span>
                      <PriorityBadge priority={item.priority} />
                    </div>
                    <p className="font-sans text-sm text-text-primary line-clamp-2">
                      {item.title}
                    </p>
                    {boeUrl(item.boeRef) && (
                      <a href={boeUrl(item.boeRef)!} target="_blank" rel="noopener noreferrer" className="font-mono text-[10px] underline">
                        Ver en boe.es ↗
                      </a>
                    )}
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
