'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { RegulatoryItem } from '@/lib/mock-data'
import { boeSourceUrl, isTypingTarget, longDate, shortDate, todayISO } from '@/lib/midnight'
import { EmptyPanel, ErrorPanel, Kbd, PageHeader, SkeletonRows } from '@/components/midnight/ui'
import { usePageActions, useMidnight } from '@/components/midnight/context'

const PAGE_SIZE = 60
const SECTION_NAMES: Record<string, string> = {
  I: 'Disposiciones generales',
  II: 'Autoridades y personal',
  III: 'Otras disposiciones',
  IV: 'Administración de Justicia',
  V: 'Anuncios',
}

function shiftDay(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export default function MidnightRegulatory() {
  const router = useRouter()
  const { paletteOpen, helpOpen } = useMidnight()
  const [date, setDate] = useState(todayISO())
  const [items, setItems] = useState<RegulatoryItem[]>([])
  const [affected, setAffected] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statsError, setStatsError] = useState(false)
  const [search, setSearch] = useState('')
  const [section, setSection] = useState<string>('all')
  const [onlyAffecting, setOnlyAffecting] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)

  const load = useCallback(
    async (d: string) => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/regulatory?date=${d}`)
        if (res.status === 401) {
          router.push('/login')
          return
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        setItems(Array.isArray(data) ? data : [])
      } catch (e) {
        setItems([])
        setError(`No se ha podido cargar el archivo del ${longDate(d)} (${e instanceof Error ? e.message : 'error'}).`)
      } finally {
        setLoading(false)
      }
    },
    [router],
  )

  useEffect(() => {
    void load(date)
    setOpen(null)
  }, [date, load])

  useEffect(() => {
    fetch('/api/matches/stats')
      .then((r) => {
        if (!r.ok) throw new Error()
        return r.json()
      })
      .then((d) => setAffected(d?.affectedByRegulation ?? {}))
      .catch(() => setStatsError(true))
  }, [])

  useEffect(() => setVisible(PAGE_SIZE), [search, section, date, onlyAffecting])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (paletteOpen || helpOpen || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '[') setDate((d) => shiftDay(d, -1))
      else if (e.key === ']') setDate((d) => shiftDay(d, 1))
      else if (e.key === '/') document.getElementById('reg-search')?.focus()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, helpOpen])

  usePageActions([
    { id: 'prev', label: 'Día anterior', hint: '[', group: 'Archivo', onSelect: () => setDate((d) => shiftDay(d, -1)) },
    { id: 'next', label: 'Día siguiente', hint: ']', group: 'Archivo', onSelect: () => setDate((d) => shiftDay(d, 1)) },
    { id: 'today', label: 'Ir a hoy', group: 'Archivo', onSelect: () => setDate(todayISO()) },
  ])

  const sections = useMemo(() => {
    const m = new Map<string, number>()
    for (const it of items) m.set(it.section, (m.get(it.section) ?? 0) + 1)
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [items])

  const filtered = items
    .filter((it) => {
      const q = search.trim().toLowerCase()
      return (
        (section === 'all' || it.section === section) &&
        (!onlyAffecting || (affected[it.id] ?? 0) > 0) &&
        (!q || [it.title, it.aiSummary, it.department, it.boeRef].some((f) => f?.toLowerCase().includes(q)))
      )
    })
    .sort((a, b) => a.section.localeCompare(b.section) || a.department.localeCompare(b.department))

  const isToday = date === todayISO()
  const dayName = new Date(`${date}T00:00:00`).toLocaleDateString('es-ES', { weekday: 'long' })

  return (
    <>
      <PageHeader title="Normativa" meta={loading ? 'cargando…' : `${filtered.length} de ${items.length} disposiciones`}>
        <button className="m-btn" onClick={() => setDate((d) => shiftDay(d, -1))} aria-label="Día anterior">
          ← <Kbd>[</Kbd>
        </button>
        <input
          type="date"
          value={date}
          max={todayISO()}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          aria-label="Fecha de publicación"
          className="m-input m-mono !w-[136px]"
        />
        <button className="m-btn" onClick={() => setDate((d) => shiftDay(d, 1))} disabled={isToday} aria-label="Día siguiente">
          <Kbd>]</Kbd> →
        </button>
        {!isToday && (
          <button className="m-btn" onClick={() => setDate(todayISO())}>Hoy</button>
        )}
      </PageHeader>

      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[var(--m-border)] px-3 py-1.5">
        <button className="m-btn m-btn-ghost" data-active={section === 'all'} onClick={() => setSection('all')}>
          Todas <span className="m-mono text-[11px] text-[var(--m-text-3)]">{items.length}</span>
        </button>
        {sections.map(([s, n]) => (
          <button key={s} className="m-btn m-btn-ghost" data-active={section === s} onClick={() => setSection(s)} title={SECTION_NAMES[s]}>
            S.{s} <span className="hidden text-[var(--m-text-3)] md:inline">{SECTION_NAMES[s] ?? ''}</span>
            <span className="m-mono text-[11px] text-[var(--m-text-3)]">{n}</span>
          </button>
        ))}
        <button className="m-btn ml-2" aria-pressed={onlyAffecting} onClick={() => setOnlyAffecting((v) => !v)} disabled={statsError}>
          Solo las que afectan a clientes
        </button>
        <div className="relative ml-auto w-full sm:w-[260px]">
          <input
            id="reg-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar título, organismo, referencia…"
            aria-label="Buscar en el archivo"
            className="m-input pr-8"
          />
          <span className="pointer-events-none absolute right-2 top-1.5"><Kbd>/</Kbd></span>
        </div>
      </div>

      {statsError && (
        <div role="alert" className="shrink-0 border-b border-[var(--m-border)] px-4 py-1.5 text-[12px] font-medium text-[var(--m-error)]">
          No se han podido cargar los recuentos de clientes afectados; la columna «Clientes» no es fiable ahora mismo.
        </div>
      )}

      <div className="m-label hidden h-7 shrink-0 items-center gap-3 border-b border-[var(--m-border)] px-4 md:flex">
        <span className="w-[34px]">Secc.</span>
        <span className="w-[132px]">Referencia</span>
        <span className="min-w-0 flex-1">Título</span>
        <span className="w-[22%] truncate">Organismo</span>
        <span className="w-[84px] text-right">Clientes</span>
        <span className="w-[56px] text-right">Plazo</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <SkeletonRows rows={10} />
        ) : error ? (
          <ErrorPanel title="Error al cargar el archivo" detail={error} onRetry={() => void load(date)} />
        ) : items.length === 0 ? (
          <EmptyPanel
            title={`Sin disposiciones el ${dayName} ${longDate(date)}`}
            detail={new Date(`${date}T00:00:00`).getDay() === 0 ? 'El BOE no se publica los domingos.' : 'Puede ser un día sin boletín o que aún no se haya ingerido.'}
          >
            <button className="m-btn" onClick={() => setDate((d) => shiftDay(d, -1))}>Ver el día anterior</button>
          </EmptyPanel>
        ) : filtered.length === 0 ? (
          <EmptyPanel title="Ninguna disposición coincide con los filtros" detail={`Hay ${items.length} disposiciones ese día.`}>
            <button className="m-btn" onClick={() => { setSearch(''); setSection('all'); setOnlyAffecting(false) }}>Quitar filtros</button>
          </EmptyPanel>
        ) : (
          <>
            {filtered.slice(0, visible).map((it) => {
              const n = affected[it.id] ?? 0
              const url = boeSourceUrl(it.boeRef)
              const isOpen = open === it.id
              return (
                <div key={it.id} className="m-row">
                  <div className="m-row-hover flex min-h-9 items-center gap-3 px-4 py-1.5">
                    <button
                      onClick={() => setOpen(isOpen ? null : it.id)}
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className={`m-chip w-[34px] justify-center ${it.section === 'I' ? '!border-[var(--m-accent)] !bg-[var(--m-accent-soft)] !text-[var(--m-text)]' : ''}`}>S.{it.section || '—'}</span>
                      <span className="m-mono hidden w-[132px] shrink-0 text-[11px] text-[var(--m-text-3)] md:block">{it.boeRef || '—'}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px]">{it.title}</span>
                      <span className="hidden w-[22%] shrink-0 truncate text-[12px] text-[var(--m-text-3)] md:block">{it.department}</span>
                    </button>
                    <span className="m-mono w-[84px] text-right text-[11.5px]">
                      {statsError ? (
                        <span className="text-[var(--m-text-3)]">—</span>
                      ) : n > 0 ? (
                        <Link href={`/d/matches?regulation=${it.id}`} className="text-[var(--m-accent)] hover:underline">
                          {n} {n === 1 ? 'cliente' : 'clientes'}
                        </Link>
                      ) : (
                        <span className="text-[var(--m-text-3)]">0 clientes</span>
                      )}
                    </span>
                    <span className="m-mono hidden w-[56px] text-right text-[11.5px] text-[var(--m-text-2)] md:block">{shortDate(it.deadline)}</span>
                  </div>
                  {isOpen && (
                    <div className="border-t border-[var(--m-border)] bg-[var(--m-panel)] px-4 py-3 md:pl-[66px]">
                      <p className="mb-2 text-[13.5px] leading-relaxed">{it.title}</p>
                      {it.aiSummary ? (
                        <p className="max-w-3xl text-[13px] leading-relaxed text-[var(--m-text-2)]">{it.aiSummary}</p>
                      ) : (
                        <p className="text-[13px] text-[var(--m-text-3)]">Esta disposición aún no tiene resumen.</p>
                      )}
                      <dl className="m-mono mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-[var(--m-text-3)]">
                        <div><dt className="inline">publicada </dt><dd className="inline text-[var(--m-text-2)]">{longDate(it.publicationDate)}</dd></div>
                        <div><dt className="inline">vigente </dt><dd className="inline text-[var(--m-text-2)]">{longDate(it.effectiveDate)}</dd></div>
                        <div><dt className="inline">plazo </dt><dd className="inline text-[var(--m-text-2)]">{longDate(it.deadline)}</dd></div>
                        <div><dt className="inline">CNAE </dt><dd className="inline text-[var(--m-text-2)]">{it.affectedSectors.length ? it.affectedSectors.join(', ') : 'todos'}</dd></div>
                        <div><dt className="inline">sección </dt><dd className="inline text-[var(--m-text-2)]">{SECTION_NAMES[it.section] ?? it.section}</dd></div>
                      </dl>
                      <div className="mt-3 flex gap-2">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer" className="m-btn">Ver en boe.es ↗</a>
                        ) : (
                          <span className="text-[12px] text-[var(--m-text-3)]">Sin referencia BOE.</span>
                        )}
                        {n > 0 && <Link href={`/d/matches?regulation=${it.id}`} className="m-btn m-btn-primary">Ver {n === 1 ? '1 acción' : `${n} clientes afectados`}</Link>}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {filtered.length > visible && (
              <div className="flex justify-center p-3">
                <button className="m-btn" onClick={() => setVisible((v) => v + PAGE_SIZE)}>Cargar más ({filtered.length - visible} restantes)</button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
