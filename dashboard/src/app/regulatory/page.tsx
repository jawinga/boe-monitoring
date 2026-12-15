'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { ErrorState, LoadingState, EmptyFiltered } from '@/components/DataState'
import { boeUrl, countRegulations } from '@/lib/labels'
import type { RegulatoryItem } from '@/lib/mock-data'

// ─── Section styles ──────────────────────────────────────────────────────────

const SECTION_STYLES: Record<string, string> = {
  I:   'border-text-primary font-bold bg-text-primary text-bg-elevated',
  II:  'border-text-primary font-bold bg-text-primary text-bg-elevated',
  III: 'border-text-primary font-bold bg-text-primary text-bg-elevated',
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

// ─── Regulatory card ─────────────────────────────────────────────────────────

function RegulatoryCard({ item }: { item: RegulatoryItem }) {
  return (
    <div className="border-[2px] border-border-heavy bg-bg-elevated transition-transform hover:-translate-y-1 relative shadow-[6px_6px_0_0_rgba(10,10,10,1)]">
      <div className="p-6">
        {/* Header row */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SectionBadge section={item.section} />
          <span className="font-mono text-sm font-bold border-b-2 border-border-light">{item.boeRef}</span>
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
      </div>

      <div className="px-6 pb-4 flex flex-wrap items-center gap-4 font-mono text-xs uppercase tracking-widest">
        {boeUrl(item.boeRef) ? (
          <a href={boeUrl(item.boeRef)!} target="_blank" rel="noopener noreferrer" className="font-bold underline hover:text-accent-danger">
            Ver en boe.es ↗
          </a>
        ) : (
          <span className="text-text-secondary">Enlace al BOE no disponible</span>
        )}
        <Link href="/matches" className="font-bold underline hover:text-accent-danger">
          Ver clientes afectados
        </Link>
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
            <p className="text-text-muted mb-1 font-bold">Plazo máximo</p>
            <p className={item.deadline ? 'text-accent-warning font-bold' : 'text-text-primary'}>{formatDate(item.deadline)}</p>
         </div>
         <div className="p-3">
            <p className="text-text-muted mb-1 font-bold">Afecta a</p>
            <p className="text-text-primary truncate">
               {item.affectedSectors.length > 0 ? `${item.affectedSectors.length} sectores CNAE` : 'Todos los sectores'}
            </p>
         </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type SectionFilter = 'all' | 'I' | 'II' | 'III'
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'

export default function RegulatoryPage() {
  const router = useRouter()
  const [items, setItems] = useState<RegulatoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Filters
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()))
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')

  const loadItems = useCallback(async (date: string) => {
    setLoading(true)
    setLoadError(null)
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
      setItems([])
      setLoadError('No se han podido cargar las disposiciones.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadItems(selectedDate)
  }, [selectedDate, loadItems])

  // Client-side filtering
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
    <main id="main" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              BOE · Edición del día
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Archivo del BOE
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
            <div className="text-right">
              <p className="text-text-secondary mb-1">Ese día</p>
              <p className="font-bold text-text-primary">{countRegulations(items.length)}</p>
            </div>
            <a
              href={`https://www.boe.es/boe/dias/${selectedDate.slice(0, 4)}/${selectedDate.slice(5, 7)}/${selectedDate.slice(8, 10)}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-bg-elevated px-4 py-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors"
            >
              Ver el BOE del día ↗
            </a>
          </div>
        </header>

        {/* Filter Controls Row */}
        <div className="mb-10 p-5 border border-border-heavy bg-bg-elevated flex flex-col lg:flex-row justify-between gap-6">
           {/* Date Control */}
           <div className="flex items-center gap-4 w-full lg:w-auto">
              <button
                onClick={() => shiftDate(-1)}
                aria-label="Día anterior"
                className="font-mono text-[9px] font-bold p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
              >
                 ←
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toISODate(new Date())}
                aria-label="Fecha del BOE"
                className="font-mono text-sm bg-transparent border-b-2 border-border-heavy outline-none focus:border-text-primary"
              />
              <span className="font-sans text-sm text-text-secondary capitalize hidden md:inline">{displayDate}</span>
              <button
                onClick={() => shiftDate(1)}
                aria-label="Día siguiente"
                disabled={isToday}
                className="font-mono text-[9px] font-bold p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-text-primary"
              >
                 →
              </button>
              {!isToday && (
                <button
                  onClick={() => setSelectedDate(toISODate(new Date()))}
                  className="ml-2 font-mono text-[10px] uppercase font-bold tracking-widest text-text-primary border-b border-text-primary hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer"
                >
                  Ir a hoy
                </button>
              )}
           </div>

           {/* Search */}
           <input
             type="search"
             value={search}
             onChange={(e) => setSearch(e.target.value)}
             placeholder="Buscar por título, resumen, ministerio o referencia"
             aria-label="Buscar disposiciones"
             className="w-full lg:w-72 border-b-2 border-border-heavy bg-transparent py-2 font-sans text-sm outline-none focus:border-text-primary"
           />

           {/* Filters */}
           <div className="flex flex-col md:flex-row gap-6 w-full lg:w-auto lg:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">Sección del BOE</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setSectionFilter('all')} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>Todas</button>
                    {(['I', 'II', 'III'] as const).map((s) => (
                      <button key={s} onClick={() => setSectionFilter(s)} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{s}</button>
                    ))}
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">Prioridad</span>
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
          <LoadingState label="Cargando disposiciones…" />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => loadItems(selectedDate)} />
        ) : items.length === 0 ? (
          <div className="border border-border-heavy p-12 text-center bg-bg-elevated">
            <p className="font-serif text-2xl font-bold mb-2">No hay disposiciones para este día</p>
            <p className="font-sans text-sm text-text-secondary">El BOE no se publica los domingos ni en festivos. Prueba con otro día.</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyFiltered what="disposición" onClear={() => { setSearch(''); setSectionFilter('all'); setPriorityFilter('all') }} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((item) => (
              <RegulatoryCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
