'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import type { RegulatoryItem, ClientMatch } from '@/lib/mock-data'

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
  const [affectedByItem, setAffectedByItem] = useState<Record<string, number>>({})

  // Filters
  const [selectedDate, setSelectedDate] = useState(toISODate(new Date()))
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')

  const loadItems = useCallback(async (date: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/regulatory?date=${date}`)
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (res.ok) {
        const data = await res.json()
        setItems(Array.isArray(data) ? data : [])
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [router])

  // Count distinct affected clients per regulation
  useEffect(() => {
    fetch('/api/matches')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const list: ClientMatch[] = Array.isArray(data) ? data : data.matches ?? []
        const sets: Record<string, Set<string>> = {}
        for (const m of list) {
          if (m.status === 'descartada') continue
          ;(sets[m.regulatoryItemId] ??= new Set()).add(m.clientCIF)
        }
        setAffectedByItem(Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.size])))
      })
      .catch(() => {})
  }, [])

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
    <main className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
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
              <p className="font-bold text-text-primary">{items.length} Docs</p>
            </div>
            <button
               disabled
               className="bg-bg-elevated text-text-muted px-4 py-2 border border-border-heavy cursor-not-allowed hidden md:block"
            >
               SINC: AUTOMÁTICO
            </button>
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
                className="font-mono text-[9px] font-bold p-2 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
              >
                 [-]
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toISODate(new Date())}
                className="font-mono text-sm bg-transparent border-b-2 border-border-heavy outline-none focus:border-text-primary uppercase"
              />
              <button
                onClick={() => shiftDate(1)}
                disabled={isToday}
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
                    <button onClick={() => setSectionFilter('all')} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>TOD</button>
                    {(['I', 'II', 'III'] as const).map((s) => (
                      <button key={s} onClick={() => setSectionFilter(s)} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${sectionFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>{s}</button>
                    ))}
                 </div>
              </div>

              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">ALERTA/PRIORIDAD</span>
                 <div className="flex flex-wrap gap-2">
                    <button onClick={() => setPriorityFilter('all')} className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary'}`}>TOD</button>
                    {([
                      { value: 'alta' as const, label: 'Alr' },
                      { value: 'media' as const, label: 'Med' },
                      { value: 'baja' as const, label: 'Baj' },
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
        ) : filtered.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold">
              SIN RESULTADOS · AJUSTE LOS PARÁMETROS O FECHA
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((item) => (
              <RegulatoryCard key={item.id} item={item} affectedCount={affectedByItem[item.id] ?? 0} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
