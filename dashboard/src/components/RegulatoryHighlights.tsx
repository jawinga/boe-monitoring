'use client'

import { useState } from 'react'
import type { RegulatoryItem, Priority } from '@/lib/mock-data'
import { Badge, Button, Card, EmptyState } from '@/components/ui'
import { PriorityTag } from './TeamActions'
import { boeUrl } from '@/lib/boe'

function formatDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const HIGHLIGHT_PRIORITIES: Priority[] = ['alta', 'media']

const LINK = 'rounded-sm font-medium text-ink underline underline-offset-4 hover:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

export default function RegulatoryHighlights({ items }: { items: RegulatoryItem[] }) {
  const [showAll, setShowAll] = useState(false)

  const highlights = items.filter((item) => HIGHLIGHT_PRIORITIES.includes(item.priority))
  const otherItems = items.filter((item) => !HIGHLIGHT_PRIORITIES.includes(item.priority))

  return (
    <div>
      {items.length === 0 ? (
        <EmptyState title="No hay disposiciones disponibles">
          Cuando se publique normativa nueva en el BOE, los titulares aparecerán aquí.
        </EmptyState>
      ) : highlights.length === 0 ? (
        <EmptyState title="No hay disposiciones destacadas hoy" />
      ) : (
        <div className="flex flex-col gap-4">
          {highlights.map((item) => {
            const url = boeUrl(item.boeRef)
            return (
              <Card
                key={item.id}
                as="article"
                kicker={`Sección ${item.section} · ${item.department}`}
                title={item.title}
                headingLevel={3}
                headerAside={<PriorityTag priority={item.priority} />}
              >
                <p className="text-sm leading-relaxed text-ink-2">{item.aiSummary}</p>

                <dl className="m-0 mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Vigente desde</dt>
                    <dd className="m-0 font-mono text-ink">{item.effectiveDate ? formatDate(item.effectiveDate) : 'Inmediata'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Plazo máximo</dt>
                    <dd className={`m-0 font-mono ${item.deadline ? 'font-semibold text-accent' : 'text-ink'}`}>
                      {item.deadline ? formatDate(item.deadline) : 'Sin plazo'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge mono>{item.boeRef}</Badge>
                  {item.affectedSectors.slice(0, 2).map((sector) => (
                    <Badge key={sector} mono>CNAE {sector}</Badge>
                  ))}
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer" className={`${LINK} ml-auto inline-flex min-h-11 items-center text-sm`}>
                      Ver en el BOE <span aria-hidden="true">&nbsp;↗</span>
                      <span className="sr-only"> (se abre en una pestaña nueva)</span>
                    </a>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {otherItems.length > 0 && (
        <div className="mt-6">
          <Button variant="secondary" block onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? 'Ocultar el resto del BOE' : `Ver el resto del BOE (${otherItems.length})`}
          </Button>

          {showAll && (
            <ul className="m-0 mt-3 list-none rounded-lg border border-rule bg-surface p-0">
              {otherItems.map((item) => {
                const url = boeUrl(item.boeRef)
                return (
                  <li key={item.id} className="border-t border-rule px-4 py-3 first:border-t-0">
                    <div className="mb-1 flex items-start justify-between gap-3">
                      <span className="font-mono text-xs text-muted">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>
                            {item.boeRef} <span aria-hidden="true">↗</span>
                            <span className="sr-only"> (se abre en una pestaña nueva)</span>
                          </a>
                        ) : item.boeRef}
                      </span>
                      <PriorityTag priority={item.priority} />
                    </div>
                    <p className="line-clamp-2 text-sm text-ink">{item.title}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
