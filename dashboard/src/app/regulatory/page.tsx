'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import type { RegulatoryItem } from '@/lib/mock-data'

// ─── Section styles ──────────────────────────────────────────────────────────

const SECTION_STYLES: Record<string, { bg: string; text: string }> = {
  I:   { bg: '#1E40AF', text: '#ffffff' },
  II:  { bg: '#dbeafe', text: '#1e40af' },
  III: { bg: '#f5f5f4', text: '#6b7280' },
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
      className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      Secc. {section}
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
    <div
      className="rounded-xl p-6 transition-shadow duration-200 hover:shadow-md"
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e5e5',
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
      }}
    >
      {/* Header row */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SectionBadge section={item.section} />
        <span className="font-mono text-xs" style={{ color: '#1E40AF' }}>{item.boeRef}</span>
        <span className="ml-auto flex-shrink-0">
          <PriorityBadge priority={item.priority} />
        </span>
      </div>

      {/* Department */}
      <p className="mb-1 text-xs font-medium uppercase tracking-wide" style={{ color: '#9ca3af' }}>
        {item.department}
      </p>

      {/* Title */}
      <h3 className="mb-3 text-sm font-semibold" style={{ color: '#1a1a1a', lineHeight: 1.4 }}>
        {item.title}
      </h3>

      {/* AI Summary */}
      {item.aiSummary && (
        <p className="mb-4 text-sm leading-relaxed" style={{ color: '#6b7280', lineHeight: 1.65 }}>
          {item.aiSummary}
        </p>
      )}

      {/* Meta footer */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" style={{ borderTop: '1px solid #f5f5f4', paddingTop: '12px' }}>
        <div className="flex items-center gap-1.5">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ color: '#9ca3af' }}>
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span style={{ color: '#9ca3af' }}>Publicado:</span>
          <span style={{ color: '#6b7280' }}>{formatDate(item.publicationDate)}</span>
        </div>

        {item.effectiveDate && (
          <div className="flex items-center gap-1.5">
            <span style={{ color: '#9ca3af' }}>Vigente:</span>
            <span style={{ color: '#6b7280' }}>{formatDate(item.effectiveDate)}</span>
          </div>
        )}

        {item.deadline && (
          <div className="flex items-center gap-1.5">
            <span style={{ color: '#9ca3af' }}>Plazo:</span>
            <span className="font-semibold" style={{ color: '#d97706' }}>{formatDate(item.deadline)}</span>
          </div>
        )}

        {item.affectedSectors.length > 0 && (
          <div className="flex items-center gap-1.5 ml-auto">
            <span style={{ color: '#9ca3af' }}>Sectores:</span>
            <div className="flex gap-1">
              {item.affectedSectors.slice(0, 4).map((s) => (
                <span
                  key={s}
                  className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                  style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
                >
                  {s}
                </span>
              ))}
              {item.affectedSectors.length > 4 && (
                <span className="text-[10px]" style={{ color: '#9ca3af' }}>
                  +{item.affectedSectors.length - 4}
                </span>
              )}
            </div>
          </div>
        )}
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

  useEffect(() => {
    loadItems(selectedDate)
  }, [selectedDate, loadItems])

  // Client-side filtering (search, section, priority)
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

  // Counts
  const highCount = items.filter((i) => i.priority === 'alta').length
  const medCount  = items.filter((i) => i.priority === 'media').length
  const lowCount  = items.filter((i) => i.priority === 'baja' || i.priority === 'informativa').length

  // Date navigation
  function shiftDate(days: number) {
    const d = new Date(selectedDate + 'T12:00:00')
    d.setDate(d.getDate() + days)
    setSelectedDate(toISODate(d))
  }

  const isToday = selectedDate === toISODate(new Date())

  const filterBtnBase: React.CSSProperties = {
    border: '1px solid #e5e5e5',
    borderRadius: '9999px',
    padding: '4px 14px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 200ms',
  }

  function filterStyle(active: boolean, activeColor = '#1E40AF'): React.CSSProperties {
    return active
      ? { ...filterBtnBase, backgroundColor: activeColor, color: '#ffffff', borderColor: activeColor }
      : { ...filterBtnBase, backgroundColor: '#ffffff', color: '#6b7280' }
  }

  const navUser = { email: '', fullName: null, role: 'member' as const }

  const displayDate = new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Page header */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
            Normativa publicada
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
            Consulta las disposiciones publicadas en el BOE por fecha
          </p>
        </header>

        {/* Date navigation */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            onClick={() => shiftDate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', color: '#6b7280' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f5f5f4' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff' }}
            aria-label="Día anterior"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div className="flex items-center gap-3">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              max={toISODate(new Date())}
              className="rounded-lg px-3 py-2 text-sm cursor-pointer"
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e5e5e5',
                color: '#1a1a1a',
                outline: 'none',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e5e5' }}
            />
            <span className="text-sm font-medium capitalize" style={{ color: '#374151' }}>
              {displayDate}
            </span>
          </div>

          <button
            onClick={() => shiftDate(1)}
            disabled={isToday}
            className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5', color: '#6b7280' }}
            onMouseEnter={(e) => { if (!isToday) e.currentTarget.style.backgroundColor = '#f5f5f4' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff' }}
            aria-label="Día siguiente"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          {!isToday && (
            <button
              onClick={() => setSelectedDate(toISODate(new Date()))}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
              style={{ backgroundColor: '#dbeafe', color: '#1E40AF' }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#bfdbfe' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#dbeafe' }}
            >
              Hoy
            </button>
          )}

          {!loading && (
            <span className="text-sm" style={{ color: '#9ca3af' }}>
              {items.length} disposiciones
            </span>
          )}
        </div>

        {/* Search */}
        <div className="mb-4 relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2"
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por título, resumen, departamento o referencia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg py-2.5 pl-10 pr-4 text-sm"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e5e5e5',
              color: '#1a1a1a',
              outline: 'none',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e5e5' }}
          />
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-4">
          {/* Section filters */}
          <div className="flex flex-wrap gap-2">
            <span className="py-1 text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>Sección:</span>
            <button onClick={() => setSectionFilter('all')} style={filterStyle(sectionFilter === 'all')}>Todas</button>
            {(['I', 'II', 'III'] as const).map((s) => (
              <button key={s} onClick={() => setSectionFilter(s)} style={filterStyle(sectionFilter === s)}>
                {s} — {SECTION_LABELS[s]}
              </button>
            ))}
          </div>

          {/* Priority filters */}
          <div className="flex flex-wrap gap-2">
            <span className="py-1 text-xs font-semibold uppercase tracking-wide" style={{ color: '#9ca3af' }}>Prioridad:</span>
            <button onClick={() => setPriorityFilter('all')} style={filterStyle(priorityFilter === 'all')}>Todas</button>
            {([
              { value: 'alta' as const, label: 'Alta', color: '#92400e' },
              { value: 'media' as const, label: 'Media', color: '#1E40AF' },
              { value: 'baja' as const, label: 'Baja', color: '#065f46' },
            ]).map(({ value, label, color }) => (
              <button key={value} onClick={() => setPriorityFilter(value)} style={filterStyle(priorityFilter === value, color)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary pills */}
        {!loading && items.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-3">
            {[
              { label: 'Alta prioridad',  count: highCount, bg: '#fef3c7', text: '#92400e' },
              { label: 'Media prioridad', count: medCount,  bg: '#dbeafe', text: '#1e40af' },
              { label: 'Baja / Info',     count: lowCount,  bg: '#f5f5f4', text: '#6b7280' },
            ].map(({ label, count, bg, text }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-full px-4 py-1.5"
                style={{ backgroundColor: bg }}
              >
                <span className="text-lg font-bold" style={{ color: text, lineHeight: 1 }}>{count}</span>
                <span className="text-sm font-medium" style={{ color: text }}>{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div
              className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: '#dbeafe', borderTopColor: '#1E40AF' }}
              aria-label="Cargando..."
            />
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="rounded-xl p-12 text-center"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
          >
            <p className="text-sm" style={{ color: '#9ca3af' }}>
              {items.length === 0
                ? 'No hay disposiciones publicadas en esta fecha.'
                : 'No se encontraron disposiciones con los filtros seleccionados.'
              }
            </p>
          </div>
        ) : (
          <div className="space-y-4">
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
