'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { boeUrl } from '@/lib/boe'
import type { RegulatoryItem } from '@/lib/mock-data'

// ─── Section styles ──────────────────────────────────────────────────────────

const SECTION_STYLES: Record<string, string> = {
  I:   'bg-terracotta text-white',
  II:  'bg-ochre text-text-primary',
  III: 'bg-sage text-text-primary',
}

const SECTION_LABELS: Record<string, string> = {
  I:   'Disposiciones generales',
  II:  'Autoridades y personal',
  III: 'Otras disposiciones',
}

function SectionBadge({ section }: { section: string }) {
  const s = SECTION_STYLES[section] ?? SECTION_STYLES['III']
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${s}`}>
      Sección {section} · {SECTION_LABELS[section] ?? 'Otras disposiciones'}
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

// ─── Regulatory card ─────────────────────────────────────────────────────────

function RegulatoryCard({ item, affectedCount }: { item: RegulatoryItem; affectedCount: number }) {
  const meta = [
    { label: 'Publicado', value: formatDate(item.publicationDate), tone: '' },
    { label: 'Entra en vigor', value: formatDate(item.effectiveDate), tone: '' },
    { label: 'Plazo máximo', value: formatDate(item.deadline), tone: item.deadline ? 'text-accent-danger' : '' },
    {
      label: 'Sectores',
      value: item.affectedSectors.length > 0
        ? `${item.affectedSectors.length} ${item.affectedSectors.length === 1 ? 'sector' : 'sectores'}`
        : 'Todos los sectores',
      tone: '',
    },
  ]
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[2rem] bg-bg-elevated shadow-warm transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex-1 p-7">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SectionBadge section={item.section} />
          <span className="ml-auto">
            <PriorityBadge priority={item.priority} />
          </span>
        </div>

        <p className="mb-2 text-sm font-bold text-text-muted">{item.department}</p>
        <h3 className="mb-4 font-display text-2xl font-extrabold leading-tight">{item.title}</h3>

        {item.aiSummary && (
          <p className="mb-5 rounded-2xl bg-butter p-4 text-base leading-relaxed text-text-primary">{item.aiSummary}</p>
        )}

        {affectedCount > 0 ? (
          <Link
            href={`/matches?regulation=${encodeURIComponent(item.id)}`}
            className="inline-block rounded-full bg-terracotta px-5 py-2 text-sm font-extrabold text-white transition-colors hover:bg-terracotta-deep"
          >
            {affectedCount} {affectedCount === 1 ? 'cliente afectado' : 'clientes afectados'} →
          </Link>
        ) : (
          <span className="inline-block rounded-full bg-sand px-4 py-1.5 text-sm font-bold text-text-muted">Ningún cliente afectado</span>
        )}
      </div>

      <dl className="mx-5 mb-5 grid grid-cols-2 gap-2 text-sm">
        {meta.map((m) => (
          <div key={m.label} className="rounded-2xl bg-bg-primary p-3">
            <dt className="text-xs font-bold text-text-muted">{m.label}</dt>
            <dd className={`truncate font-extrabold ${m.tone}`}>{m.value}</dd>
          </div>
        ))}
      </dl>

      {boeUrl(item.boeRef) && (
        <a
          href={boeUrl(item.boeRef)!}
          target="_blank"
          rel="noopener noreferrer"
          className="block bg-sand px-7 py-3 text-sm font-extrabold text-text-primary transition-colors hover:bg-ochre"
        >
          {item.boeRef} · Ver en boe.es ↗
        </a>
      )}
    </article>
  )
}

const PAGE_SIZE = 48

// ─── Page ─────────────────────────────────────────────────────────────────────

type SectionFilter = 'all' | 'I' | 'II' | 'III'
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'

export default function RegulatoryPage() {
  const router = useRouter()
  const [items, setItems] = useState<RegulatoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [affectedByItem, setAffectedByItem] = useState<Record<string, number>>({})
  const [error, setError] = useState(false)

  // Filters
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()))
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [visible, setVisible] = useState(PAGE_SIZE)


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

  // Count distinct affected clients per regulation
  useEffect(() => {
    fetch('/api/matches/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.affectedByRegulation) setAffectedByItem(data.affectedByRegulation)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadItems(selectedDate)
  }, [selectedDate, loadItems])

  // Client-side filtering
  useEffect(() => {
    setVisible(PAGE_SIZE)
  }, [search, sectionFilter, priorityFilter, selectedDate])

  const filtered = items.filter((item) => {
    const matchesSearch =
      !search ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.aiSummary?.toLowerCase().includes(search.toLowerCase()) ||
      item.department.toLowerCase().includes(search.toLowerCase()) ||
      item.boeRef.toLowerCase().includes(search.toLowerCase())

    const matchesSection = sectionFilter === 'all' || item.section === sectionFilter
    const matchesPriority = priorityFilter === 'all' || item.priority === priorityFilter

    return matchesSearch && matchesSection && matchesPriority
  })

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
    <main id="main-content" className="min-h-screen bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1240px] px-6 pb-4 pt-4">
        {/* Header */}
        <header className="mb-10 relative overflow-hidden rounded-[2.5rem] bg-bg-dark text-text-inverse px-8 py-10 md:px-12 md:py-12">
          <div aria-hidden className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/25" />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-base font-bold opacity-90">Lo que ha publicado el BOE</p>
              <h1 className="font-display text-6xl font-extrabold leading-[0.95] md:text-7xl" style={{ color: 'inherit' }}>Normativa</h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-white/80 px-5 py-2 text-base font-extrabold text-text-primary">{items.length} {items.length === 1 ? 'disposición' : 'disposiciones'}</span>
              
            </div>
          </div>
        </header>

        {/* Filter Controls Row */}
        <div className="mb-10 p-5 rounded-[2rem] bg-bg-elevated shadow-warm flex flex-col lg:flex-row justify-between gap-6">
           {/* Search */}
           <div className="font-sans text-sm w-full lg:flex-1">
              <input
                type="text"
                placeholder="Buscar por título, referencia o departamento"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-line bg-bg-primary px-5 py-3 placeholder-text-muted text-text-primary outline-none focus:border-terracotta transition-colors "
              />
           </div>

           {/* Date Control */}
           <div className="flex items-center gap-4 w-full lg:w-auto">
              <button
                onClick={() => shiftDate(-1)}
                aria-label="Día anterior"
                className="font-sans text-xs font-bold p-2 border border-line hover:bg-terracotta hover:text-white transition-colors cursor-pointer"
              >
                 ←
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toISODate(new Date())}
                aria-label="Fecha"
                className="font-sans text-sm bg-transparent border-b border-line outline-none focus:border-terracotta "
              />
              <span className="hidden md:inline font-sans text-xs text-text-secondary" aria-live="polite">
                {displayDate}
              </span>
              <button
                onClick={() => shiftDate(1)}
                disabled={isToday}
                aria-label="Día siguiente"
                className="font-sans text-xs font-bold p-2 border border-line hover:bg-terracotta hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-text-primary"
              >
                 →
              </button>
              {!isToday && (
                <button
                  onClick={() => setSelectedDate(toISODate(new Date()))}
                  className="ml-2 font-sans text-xs font-bold text-text-primary border-b border-terracotta hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer"
                >
                  HOY
                </button>
              )}
           </div>

           {/* Filters */}
           <div className="flex flex-col md:flex-row gap-6 w-full lg:w-auto lg:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-sans text-xs text-text-secondary font-bold">Sección del BOE</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setSectionFilter('all')} className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${sectionFilter === 'all' ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary'}`}>Todas</button>
                    {(['I', 'II', 'III'] as const).map((s) => (
                      <button key={s} onClick={() => setSectionFilter(s)} className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${sectionFilter === s ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary'}`}>{s}</button>
                    ))}
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-sans text-xs text-text-secondary font-bold">Prioridad</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setPriorityFilter('all')} className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${priorityFilter === 'all' ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary'}`}>Todas</button>
                    {([
                      { value: 'alta' as const, label: 'Alta' },
                      { value: 'media' as const, label: 'Media' },
                      { value: 'baja' as const, label: 'Baja' },
                      { value: 'informativa' as const, label: 'Informativa' },
                    ]).map(({ value, label }) => (
                      <button key={value} onClick={() => setPriorityFilter(value)} className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${priorityFilter === value ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary'}`}>{label}</button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        {/* Content Box */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-display text-2xl font-extrabold text-text-secondary animate-pulse rounded-[2rem] bg-sand">
            Cargando las disposiciones…
          </div>
        ) : error ? (
          <div role="alert" className="rounded-[2rem] bg-accent-danger-bg p-12 text-center">
            <p className="font-display text-2xl text-accent-danger font-extrabold mb-4">
              No se han podido cargar las disposiciones.
            </p>
            <button
              onClick={() => loadItems(selectedDate)}
              className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[2rem] bg-bg-elevated shadow-warm p-14 text-center">
            <p className="font-display text-2xl text-text-primary font-extrabold mb-2">
              {items.length === 0 ? 'No hay disposiciones para esta fecha' : 'Ninguna disposición coincide con tu búsqueda'}
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              {items.length === 0
                ? 'El BOE no publica domingos ni festivos. Pruebe con otra fecha.'
                : 'Pruebe con otro término de búsqueda o amplíe los filtros de sección y prioridad.'}
            </p>
            {items.length > 0 && (
              <button
                onClick={() => { setSearch(''); setSectionFilter('all'); setPriorityFilter('all') }}
                className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.slice(0, visible).map((item) => (
              <RegulatoryCard key={item.id} item={item} affectedCount={affectedByItem[item.id] ?? 0} />
            ))}
          </div>
        )}
        {!loading && filtered.length > visible && (
          <div className="mt-8 flex flex-col items-center gap-3 font-sans text-xs font-bold ">
            <span className="text-text-secondary">Mostrando {visible} de {filtered.length}</span>
            <button
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
              className="rounded-full bg-terracotta px-8 py-3 text-sm font-bold text-white cursor-pointer hover:bg-terracotta-deep"
            >
              Cargar más
            </button>
          </div>
        )}

      </div>

      <Footer />
    </main>
  )
}
