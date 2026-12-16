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
  I:   'border-text-primary font-bold text-text-primary bg-text-primary text-bg-elevated',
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
      className={`inline-flex items-center text-[10px] font-mono tracking-widest px-2 py-0.5 border ${s}`}
    >
      SR.{section}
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
  return (
    <div className="border-[2px] border-border-heavy bg-bg-elevated transition-transform hover:-translate-y-1 relative shadow-[6px_6px_0_0_rgba(10,10,10,1)]">
      <div className="p-6">
        {/* Header row */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SectionBadge section={item.section} />
          {item.boeRef ? (
            <a
              href={`https://www.boe.es/diario_boe/txt.php?id=${encodeURIComponent(item.boeRef)}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Ver en boe.es"
              className="font-mono text-sm font-bold border-b-2 border-border-light hover:border-text-primary transition-colors"
            >
              {item.boeRef} ↗
            </a>
          ) : (
            <span className="font-mono text-sm font-bold border-b-2 border-border-light">—</span>
          )}
          <span className="ml-auto">
            <PriorityBadge priority={item.priority} />
          </span>
        </div>

        {/* Department & Title */}
        <p className="mb-2 text-[10px] font-mono font-bold uppercase tracking-widest text-text-secondary">
          {item.department}
        </p>
        <h3 className="mb-4 font-serif text-2xl font-bold leading-tight text-text-primary tracking-tight">
          {item.title}
        </h3>

        {/* AI Summary */}
        {item.aiSummary && (
          <p className="mb-6 font-sans text-sm text-text-secondary leading-relaxed border-l-[3px] border-text-primary pl-4 bg-bg-primary p-3">
            {item.aiSummary}
          </p>
        )}

        {/* Affected clients */}
        <div className="font-mono text-[10px] uppercase font-bold tracking-widest">
          {affectedCount > 0 ? (
            <Link
              href={`/matches?regulation=${encodeURIComponent(item.id)}`}
              className="inline-block border border-text-primary bg-text-primary text-bg-elevated px-3 py-1.5 hover:bg-bg-elevated hover:text-text-primary transition-colors"
            >
              {affectedCount} {affectedCount === 1 ? 'cliente afectado' : 'clientes afectados'} →
            </Link>
          ) : (
            <span className="text-text-muted">0 clientes afectados</span>
          )}
        </div>
      </div>

      {/* Meta footer */}
      <div className="grid grid-cols-2 md:grid-cols-4 border-t-2 border-border-heavy bg-bg-primary divide-x divide-y md:divide-y-0 divide-border-light text-[10px] font-mono uppercase tracking-widest">
         <div className="p-3">
            <p className="text-text-muted mb-1 font-bold">Publicado</p>
            <p className="text-text-primary">{formatDate(item.publicationDate)}</p>
         </div>
         <div className="p-3">
            <p className="text-text-muted mb-1 font-bold">Vigente</p>
            <p className="text-text-primary">{formatDate(item.effectiveDate)}</p>
         </div>
         <div className="p-3">
            <p className="text-text-muted mb-1 font-bold">Plazo Max</p>
            <p className={item.deadline ? 'text-accent-warning font-bold' : 'text-text-primary'}>{formatDate(item.deadline)}</p>
         </div>
         <div className="p-3">
            <p className="text-text-muted mb-1 font-bold">Afección</p>
            <p className="text-text-primary truncate">
               {item.affectedSectors.length > 0 ? `CNAE x${item.affectedSectors.length}` : 'Universal'}
            </p>
         </div>
      </div>
      {boeUrl(item.boeRef) && (
        <a
          href={boeUrl(item.boeRef)!}
          target="_blank"
          rel="noopener noreferrer"
          className="block border-t-2 border-border-heavy p-3 font-mono text-[10px] font-bold uppercase tracking-widest text-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors"
        >
          Ver en BOE ↗
        </a>
      )}
    </div>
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
  const [subvencionesOnly, setSubvencionesOnly] = useState(false)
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
  }, [search, sectionFilter, priorityFilter, subvencionesOnly, selectedDate])

  const filtered = items.filter((item) => {
    const matchesSearch =
      !search ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.aiSummary?.toLowerCase().includes(search.toLowerCase()) ||
      item.department.toLowerCase().includes(search.toLowerCase()) ||
      item.boeRef.toLowerCase().includes(search.toLowerCase())

    const matchesSection = sectionFilter === 'all' || item.section === sectionFilter
    const matchesPriority = priorityFilter === 'all' || item.priority === priorityFilter

    const matchesSubvencion = !subvencionesOnly || item.isSubvencion === true

    return matchesSearch && matchesSection && matchesPriority && matchesSubvencion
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
    <main id="main-content" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              Edición Diaria · BOE
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Archivo Normativo
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
            <div className="text-right">
              <p className="text-text-secondary mb-1">Impactos</p>
              <p className="font-bold text-text-primary">{items.length} {items.length === 1 ? 'disposición' : 'disposiciones'}</p>
            </div>
          </div>
        </header>

        {/* Filter Controls Row */}
        <div className="mb-10 p-5 border border-border-heavy bg-bg-elevated flex flex-col lg:flex-row justify-between gap-6">
           {/* Search */}
           <div className="font-mono text-sm w-full lg:w-1/4">
              <input
                type="text"
                placeholder="BUSCAR [TÍTULO, REF, DEPTO...]"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors uppercase"
              />
           </div>

           {/* Date Control */}
           <div className="flex items-center gap-4 w-full lg:w-auto">
              <button
                onClick={() => shiftDate(-1)}
                aria-label="Día anterior"
                className="font-mono text-[9px] font-bold p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
              >
                 [-]
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toISODate(new Date())}
                aria-label="Fecha"
                className="font-mono text-sm bg-transparent border-b-2 border-border-heavy outline-none focus:border-text-primary uppercase"
              />
              <span className="hidden md:inline font-mono text-[10px] uppercase tracking-widest text-text-secondary" aria-live="polite">
                {displayDate}
              </span>
              <button
                onClick={() => shiftDate(1)}
                disabled={isToday}
                aria-label="Día siguiente"
                className="font-mono text-[9px] font-bold p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-text-primary"
              >
                 [+]
              </button>
              {!isToday && (
                <button
                  onClick={() => setSelectedDate(toISODate(new Date()))}
                  className="ml-2 font-mono text-[10px] uppercase font-bold tracking-widest text-text-primary border-b border-text-primary hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer"
                >
                  HOY
                </button>
              )}
           </div>

           {/* Filters */}
           <div className="flex flex-col md:flex-row gap-6 w-full lg:w-auto lg:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">SECCIÓN BOE</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setSectionFilter('all')} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>Todas</button>
                    {(['I', 'II', 'III'] as const).map((s) => (
                      <button key={s} onClick={() => setSectionFilter(s)} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{s}</button>
                    ))}
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">TIPO</span>
                 <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setSubvencionesOnly((v) => !v)}
                      aria-pressed={subvencionesOnly}
                      className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors cursor-pointer ${subvencionesOnly ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}
                    >
                      Subvenciones
                    </button>
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">ALERTA/PRIORIDAD</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setPriorityFilter('all')} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>Todas</button>
                    {([
                      { value: 'alta' as const, label: 'Alta' },
                      { value: 'media' as const, label: 'Media' },
                      { value: 'baja' as const, label: 'Baja' },
                      { value: 'informativa' as const, label: 'Informativa' },
                    ]).map(({ value, label }) => (
                      <button key={value} onClick={() => setPriorityFilter(value)} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === value ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{label}</button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        {/* Content Box */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
            Recuperando Archivo y Analizando Texto...
          </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-danger font-bold mb-4">
              No se han podido cargar las disposiciones.
            </p>
            <button
              onClick={() => loadItems(selectedDate)}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold mb-2">
              {items.length === 0 ? 'NO HAY DISPOSICIONES PARA ESTA FECHA' : 'SIN RESULTADOS · AJUSTE LOS PARÁMETROS'}
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              {items.length === 0
                ? 'El BOE no publica domingos ni festivos. Pruebe con otra fecha.'
                : 'Pruebe con otro término de búsqueda o amplíe los filtros de sección y prioridad.'}
            </p>
            {items.length > 0 && (
              <button
                onClick={() => { setSearch(''); setSectionFilter('all'); setPriorityFilter('all') }}
                className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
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
          <div className="mt-8 flex flex-col items-center gap-3 font-mono text-[10px] uppercase font-bold tracking-widest">
            <span className="text-text-secondary">Mostrando {visible} de {filtered.length}</span>
            <button
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
              className="border-2 border-border-heavy px-4 py-2 bg-bg-elevated cursor-pointer hover:bg-bg-secondary"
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
