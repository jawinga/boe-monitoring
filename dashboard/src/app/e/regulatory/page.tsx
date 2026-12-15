'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { boeUrl } from '@/lib/boe'
import type { RegulatoryItem } from '@/lib/mock-data'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PriorityPill,
  SearchInput,
  Skeleton,
  Tabs,
  formatDate,
  formatLongDate,
  plural,
  todayIso,
} from '../_components/ui'

type SectionFilter = 'todas' | 'I' | 'II' | 'III'

function shiftDay(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return d.toISOString().slice(0, 10)
}

export default function RegulatoryPage() {
  const today = todayIso()
  const [date, setDate] = useState(today)
  const [section, setSection] = useState<SectionFilter>('todas')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<RegulatoryItem[] | null>(null)
  const [affected, setAffected] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statsError, setStatsError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/regulatory?date=${date}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setItems((await res.json()) as RegulatoryItem[])
    } catch {
      setError('No se han podido cargar las disposiciones.')
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    setStatsError(false)
    fetch('/api/matches/stats')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((s: { affectedByRegulation: Record<string, number> }) => setAffected(s.affectedByRegulation ?? {}))
      .catch(() => setStatsError(true))
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (items ?? []).filter(
      (r) =>
        (section === 'todas' || r.section === section) &&
        (!term ||
          [r.title, r.aiSummary, r.department, r.boeRef].some((f) => f.toLowerCase().includes(term))),
    )
  }, [items, section, search])

  const countFor = (s: SectionFilter) =>
    items ? items.filter((r) => s === 'todas' || r.section === s).length : undefined

  const filtersOn = section !== 'todas' || search.trim() !== ''

  return (
    <div className="space-y-8">
      <PageHeader
        title="Normativa"
        subtitle={<span className="capitalize">{formatLongDate(date)}</span>}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDate(shiftDay(date, -1))} aria-label="Día anterior">
              ‹ Día anterior
            </Button>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              aria-label="Elegir fecha de publicación"
              className="rounded-lg border border-ve-line bg-white px-3 py-2 text-sm text-ve-ink"
            />
            <Button
              variant="secondary"
              disabled={date >= today}
              onClick={() => setDate(shiftDay(date, 1))}
              aria-label="Día siguiente"
            >
              Día siguiente ›
            </Button>
            {date !== today && (
              <Button variant="ghost" onClick={() => setDate(today)}>
                Hoy
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4">
        <Tabs<SectionFilter>
          label="Filtrar por sección del BOE"
          value={section}
          onChange={setSection}
          options={[
            { value: 'todas', label: 'Todas', count: countFor('todas') },
            { value: 'I', label: 'I · Disposiciones generales', count: countFor('I') },
            { value: 'II', label: 'II · Autoridades y personal', count: countFor('II') },
            { value: 'III', label: 'III · Otras disposiciones', count: countFor('III') },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Buscar disposiciones"
          placeholder="Buscar por título, resumen, organismo o referencia"
        />
      </div>

      {statsError && (
        <p role="alert" className="rounded-lg bg-ve-danger-soft px-4 py-2.5 text-sm text-ve-danger">
          No se ha podido cargar el número de clientes afectados. Las disposiciones se muestran sin ese dato.
        </p>
      )}

      {loading && !items ? (
        <Skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filtersOn ? 'Ninguna disposición coincide' : 'Sin disposiciones este día'}
          hint={
            filtersOn
              ? 'Prueba con otra sección o limpia la búsqueda.'
              : 'El BOE no publica los domingos ni festivos. Prueba con el día anterior.'
          }
          action={
            filtersOn ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSection('todas')
                  setSearch('')
                }}
              >
                Limpiar filtros
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setDate(shiftDay(date, -1))}>
                Ir al día anterior
              </Button>
            )
          }
        />
      ) : (
        <div className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>
          <p className="text-sm text-ve-muted">{plural(filtered.length, 'disposición', 'disposiciones')}</p>
          {filtered.map((r) => {
            const url = boeUrl(r.boeRef)
            const n = affected[r.id]
            return (
              <Card key={r.id} className="p-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ve-muted">
                  <span className="rounded-full bg-ve-soft px-2.5 py-0.5 text-xs font-medium text-ve-body">
                    Sección {r.section}
                  </span>
                  <span>{r.department}</span>
                  <span aria-hidden>·</span>
                  <span>{r.boeRef}</span>
                </div>
                <h2 className="mt-3 text-lg leading-snug">{r.title}</h2>
                {r.aiSummary && <p className="mt-2 text-[15px] text-ve-body">{r.aiSummary}</p>}

                <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-ve-muted">Publicada</dt>
                    <dd className="num mt-0.5 text-sm font-medium text-ve-ink">{formatDate(r.publicationDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ve-muted">Entra en vigor</dt>
                    <dd className="num mt-0.5 text-sm font-medium text-ve-ink">{formatDate(r.effectiveDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ve-muted">Plazo</dt>
                    <dd className="num mt-0.5 text-sm font-medium text-ve-ink">{formatDate(r.deadline)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ve-muted">Prioridad</dt>
                    <dd className="mt-0.5">
                      <PriorityPill priority={r.priority} />
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ve-line pt-4 text-sm">
                  {n !== undefined && n > 0 ? (
                    <Link
                      href={`/e/matches?regulation=${r.id}&status=todos`}
                      className="font-medium text-ve-accent-strong hover:underline"
                    >
                      {plural(n, 'cliente afectado', 'clientes afectados')}
                    </Link>
                  ) : n === 0 || (!statsError && Object.keys(affected).length > 0) ? (
                    <span className="text-ve-muted">Ningún cliente afectado</span>
                  ) : null}
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-ve-accent-strong hover:underline"
                    >
                      Ver en boe.es
                    </a>
                  ) : (
                    <span className="text-ve-muted">Sin referencia del BOE</span>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
