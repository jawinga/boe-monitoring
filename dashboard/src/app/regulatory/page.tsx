'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { boeUrl } from '@/lib/boe'
import { fold, isTypingTarget } from '@/lib/triage'
import type { RegulatoryItem } from '@/lib/mock-data'

// ─── Section styles ──────────────────────────────────────────────────────────

const SECTION_STYLES: Record<string, string> = {
  I:   'border-text-primary font-medium bg-text-primary text-bg-elevated',
  II:  'border-border-heavy text-text-primary bg-bg-primary',
  III: 'border-border-light text-text-secondary bg-transparent',
}

const SECTION_LABELS: Record<string, string> = {
  I:   'Disposiciones generales',
  II:  'Autoridades y personal',
  III: 'Otras disposiciones',
}

function SectionBadge({ section }: { section: string }) {
  const s = SECTION_STYLES[section] ?? SECTION_STYLES['III']
  return (
    <span
      className={`inline-flex shrink-0 items-center text-[10px] font-mono tracking-normal px-2 py-0.5 border ${s}`}
      title={SECTION_LABELS[section]}
    >
      Sección {section}
    </span>
  )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

// ─── Regulatory row (dense, expands in place) ────────────────────────────────

function RegulatoryRow({
  item,
  active,
  expanded,
  onToggle,
}: {
  item: RegulatoryItem
  active: boolean
  expanded: boolean
  onToggle: () => void
}) {
  const url = boeUrl(item.boeRef)
  return (
    <li id={`reg-${item.id}`} className={active ? 'bg-bg-secondary ' : ''}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-3 py-2 text-left cursor-pointer hover:bg-bg-primary"
      >
        <SectionBadge section={item.section} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-sans text-sm font-medium">{item.title}</span>
          <span className="block truncate font-sans text-xs text-text-secondary">{item.department}</span>
        </span>
        <span className="hidden shrink-0 font-mono text-[11px] text-text-secondary md:block">{item.boeRef}</span>
        <PriorityBadge priority={item.priority} />
        <span aria-hidden="true" className="font-mono text-xs">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && (
        <div className="border-t border-border-light bg-bg-elevated px-4 py-3">
          {item.aiSummary ? (
            <p className="mb-3 border-l-[3px] border-text-primary pl-3 font-sans text-sm leading-relaxed text-text-secondary">{item.aiSummary}</p>
          ) : (
            <p className="mb-3 font-sans text-sm  text-text-muted">Esta disposición todavía no tiene resumen.</p>
          )}
          <dl className="mb-3 grid grid-cols-2 gap-px border border-border-light bg-border-light font-mono text-[10px]  tracking-normal md:grid-cols-4">
            {([
              ['Publicado', formatDate(item.publicationDate), false],
              ['Entra en vigor', formatDate(item.effectiveDate), false],
              ['Plazo máximo', item.deadline ? formatDate(item.deadline) : 'Sin plazo', !!item.deadline],
              ['Afecta a', item.affectedSectors.length > 0 ? `${item.affectedSectors.length} ${item.affectedSectors.length === 1 ? 'sector' : 'sectores'}` : 'Sin sector concreto', false],
            ] as [string, string, boolean][]).map(([k, v, warn]) => (
              <div key={k} className="bg-bg-elevated p-2">
                <dt className="mb-0.5 text-text-muted">{k}</dt>
                <dd className={`font-medium ${warn ? 'text-accent-warning' : 'text-text-primary'}`}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-3">
            {url && (
              <a href={url} target="_blank" rel="noopener noreferrer" className="border border-border-heavy px-3 py-1 font-mono text-[11px] font-medium  tracking-normal hover:bg-text-primary hover:text-bg-elevated">
                Ver en BOE ↗
              </a>
            )}
            <Link href={`/matches?search=${encodeURIComponent(item.title)}`} className="font-mono text-[11px] font-medium  tracking-normal underline">
              Ver acciones relacionadas
            </Link>
            <span className="font-mono text-[11px] text-text-muted">{item.boeRef}</span>
          </div>
        </div>
      )}
    </li>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type SectionFilter = 'all' | 'I' | 'II' | 'III'
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'

function isoToEs(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** Parses DD/MM/YYYY into an ISO date, or null if it is not a real date. */
function esToIso(v: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.trim())
  if (!m) return null
  const [, dd, mm, yyyy] = m
  const dt = new Date(Number(yyyy), Number(mm) - 1, Number(dd))
  if (dt.getFullYear() !== Number(yyyy) || dt.getMonth() !== Number(mm) - 1 || dt.getDate() !== Number(dd)) return null
  return `${yyyy}-${mm}-${dd}`
}

export default function RegulatoryPage() {
  const router = useRouter()
  const [items, setItems] = useState<RegulatoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  // Filters
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()))
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [dateDraft, setDateDraft] = useState<string | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const loadItems = useCallback(async (date: string) => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetch(`/api/regulatory?date=${date}`)
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setItems(Array.isArray(data) ? data : [])
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadItems(selectedDate)
  }, [selectedDate, loadItems])

  // Client-side filtering (accent- and case-insensitive)
  const q = fold(search)
  const filtered = items.filter((item) => {
    const matchesSearch =
      !q || fold([item.title, item.aiSummary ?? '', item.department, item.boeRef].join(' ')).includes(q)
    const matchesSection = sectionFilter === 'all' || item.section === sectionFilter
    const matchesPriority = priorityFilter === 'all' || item.priority === priorityFilter
    return matchesSearch && matchesSection && matchesPriority
  })

  // J/K to move, Enter/O to expand, / to search — all rows are also clickable
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (document.body.dataset.palette === 'open') return
      if (e.key === 'Enter' && e.target instanceof HTMLElement && ['BUTTON', 'A'].includes(e.target.tagName)) return
      const key = e.key.toLowerCase()
      if (key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(filtered.length - 1, i + 1)) }
      else if (key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(0, i - 1)) }
      else if ((e.key === 'Enter' || key === 'o') && filtered[activeIdx]) setExpandedId((id) => (id === filtered[activeIdx].id ? null : filtered[activeIdx].id))
      else if (key === '/') { e.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => { setActiveIdx(0); setExpandedId(null) }, [selectedDate, search, sectionFilter, priorityFilter])
  useEffect(() => {
    const id = filtered[activeIdx]?.id
    if (id) document.getElementById(`reg-${id}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx]) // eslint-disable-line react-hooks/exhaustive-deps

  // Date navigation
  function shiftDate(days: number) {
    const d = new Date(selectedDate + 'T12:00:00')
    d.setDate(d.getDate() + days)
    setSelectedDate(toISODate(d))
  }

  const isToday = selectedDate === toISODate(new Date())

  const navUser = { email: '', fullName: null, role: 'member' as const }

  const displayDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <main className="min-h-screen  bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1560px] px-6 py-8">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b border-border-light pb-6 gap-6">
          <div>
            <p className="label-mono mb-3">
              Archivo · BOE
            </p>
            <h1 className="font-sans text-xl font-medium tracking-tight text-text-primary ">
              Archivo normativo
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px]  tracking-normal">
            <div className="text-right">
              <p className="text-text-secondary mb-1">Ese día</p>
              <p className="font-medium text-text-primary">{items.length} {items.length === 1 ? 'disposición' : 'disposiciones'}</p>
            </div>
          </div>
        </header>

        {/* Filter Controls Row */}
        <div className="mb-10 p-5 rounded-lg border border-border-light bg-bg-primary flex flex-col lg:flex-row justify-between gap-6">
           {/* Date Control */}
           <div className="flex items-center gap-4 w-full lg:w-auto">
              <button
                onClick={() => shiftDate(-1)}
                className="font-mono text-[9px] font-medium p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
              >
                 ← Día anterior
              </button>
              <input
                type="text"
                inputMode="numeric"
                placeholder="DD/MM/AAAA"
                aria-label="Fecha (DD/MM/AAAA)"
                aria-invalid={dateDraft !== null && dateDraft !== ''}
                maxLength={10}
                value={dateDraft ?? isoToEs(selectedDate)}
                onChange={(e) => {
                  const v = e.target.value
                  const iso = esToIso(v)
                  if (iso && iso <= toISODate(new Date())) {
                    setSelectedDate(iso)
                    setDateDraft(null)
                  } else {
                    setDateDraft(v)
                  }
                }}
                onBlur={() => setDateDraft(null)}
                className={`w-[110px] font-mono text-sm bg-transparent border-b outline-none focus:border-text-primary ${dateDraft ? 'border-accent-danger' : 'border-border-heavy'}`}
              />
              <button
                onClick={() => shiftDate(1)}
                disabled={isToday}
                className="font-mono text-[9px] font-medium p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-text-primary"
              >
                 Día siguiente →
              </button>
              {!isToday && (
                <button
                  onClick={() => setSelectedDate(toISODate(new Date()))}
                  className="ml-2 font-mono text-[10px]  font-medium tracking-normal text-text-primary border-b border-text-primary hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer"
                >
                  Ir a hoy
                </button>
              )}
           </div>

           {/* Filters */}
           <div className="flex flex-col md:flex-row gap-6 w-full lg:w-auto lg:justify-end md:items-end">
              <div className="flex flex-col gap-2">
                 <label htmlFor="reg-search" className="font-mono text-[9px]  tracking-normal text-text-secondary font-medium">Buscar ( / )</label>
                 <input
                   id="reg-search"
                   ref={searchRef}
                   type="search"
                   value={search}
                   onChange={(e) => setSearch(e.target.value)}
                   placeholder="Título, organismo o referencia"
                   className="border-b border-border-heavy bg-transparent py-1 font-mono text-sm outline-none placeholder:text-text-muted"
                 />
              </div>
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px]  tracking-normal text-text-secondary font-medium">Sección del BOE</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setSectionFilter('all')} aria-pressed={sectionFilter === 'all'} className={`cursor-pointer font-mono text-[10px]  font-medium px-2 py-1 border transition-colors ${sectionFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>Todos</button>
                    {(['I', 'II', 'III'] as const).map((s) => (
                      <button key={s} onClick={() => setSectionFilter(s)} aria-pressed={sectionFilter === s} className={`cursor-pointer font-mono text-[10px]  font-medium px-2 py-1 border transition-colors ${sectionFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{s}</button>
                    ))}
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px]  tracking-normal text-text-secondary font-medium">Prioridad</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setPriorityFilter('all')} aria-pressed={priorityFilter === 'all'} className={`cursor-pointer font-mono text-[10px]  font-medium px-2 py-1 border transition-colors ${priorityFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>Todos</button>
                    {([
                      { value: 'alta' as const, label: 'Alta' },
                      { value: 'media' as const, label: 'Media' },
                      { value: 'baja' as const, label: 'Baja' },
                    ]).map(({ value, label }) => (
                      <button key={value} onClick={() => setPriorityFilter(value)} aria-pressed={priorityFilter === value} className={`cursor-pointer font-mono text-[10px]  font-medium px-2 py-1 border transition-colors ${priorityFilter === value ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{label}</button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        {/* Content Box */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-mono text-sm  tracking-normal animate-pulse border border-dashed border-border-heavy">
            Cargando disposiciones…
          </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs  tracking-normal text-accent-danger font-medium mb-4">
              No se han podido cargar las disposiciones. Esto no significa que ese día no hubiera ninguna.
            </p>
            <button
              onClick={() => loadItems(selectedDate)}
              className="font-mono text-[10px]  font-medium px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="label-mono font-medium mb-2">
              {items.length === 0 ? 'No hay disposiciones para esta fecha' : 'Ninguna disposición coincide con estos filtros'}
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              {items.length === 0
                ? 'El BOE no publica domingos ni festivos. Pruebe con otra fecha.'
                : 'Pruebe con otro término de búsqueda o amplíe los filtros de sección y prioridad.'}
            </p>
            {items.length > 0 && (
              <button
                onClick={() => { setSearch(''); setSectionFilter('all'); setPriorityFilter('all') }}
                className="font-mono text-[10px]  font-medium px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-border-light rounded-lg border border-border-light bg-bg-primary" aria-label="Disposiciones">
            {filtered.map((item, i) => (
              <RegulatoryRow
                key={item.id}
                item={item}
                active={i === activeIdx}
                expanded={expandedId === item.id}
                onToggle={() => { setActiveIdx(i); setExpandedId((id) => (id === item.id ? null : item.id)) }}
              />
            ))}
          </ul>
        )}
      </div>

      <Footer />
    </main>
  )
}
