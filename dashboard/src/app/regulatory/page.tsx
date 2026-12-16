'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { Badge, Button, Card, Chip, EmptyState, Input, LinkButton, PageHeader, Skeleton, type Tone } from '@/components/ui'
import { boeUrl } from '@/lib/boe'
import type { Priority, RegulatoryItem } from '@/lib/mock-data'

// ─── Section + priority badges ───────────────────────────────────────────────

const SECTION_LABELS: Record<string, string> = {
  I: 'Disposiciones generales',
  II: 'Autoridades y personal',
  III: 'Otras disposiciones',
}

function SectionBadge({ section }: { section: string }) {
  return (
    <Badge tone={section === 'I' ? 'info' : 'neutral'} mono title={SECTION_LABELS[section]}>
      Sección {section}
    </Badge>
  )
}

const PRIORITY_META: Record<Priority, { label: string; tone: Tone }> = {
  alta: { label: 'Alta', tone: 'accent' },
  media: { label: 'Media', tone: 'warning' },
  baja: { label: 'Baja', tone: 'neutral' },
  informativa: { label: 'Informativa', tone: 'neutral' },
}

function PriorityLabel({ priority }: { priority: Priority }) {
  const m = PRIORITY_META[priority]
  return <Badge tone={m.tone}>Prioridad {m.label.toLowerCase()}</Badge>
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Whole days from today to an ISO date (negative = already passed). */
function daysUntil(iso: string): number {
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  return Math.round((new Date(iso.slice(0, 10) + 'T12:00:00').getTime() - today.getTime()) / 86_400_000)
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 font-mono text-xs tracking-wider text-muted">{label}</dt>
      <dd className="m-0 text-sm text-ink">{children}</dd>
    </div>
  )
}

// ─── Regulatory card ─────────────────────────────────────────────────────────

function RegulatoryCard({ item, affectedCount }: { item: RegulatoryItem; affectedCount: number }) {
  const url = boeUrl(item.boeRef)
  const left = item.deadline ? daysUntil(item.deadline) : null
  const urgent = left !== null && left <= 7
  return (
    <Card
      as="article"
      kicker={item.department}
      title={item.title}
      headerAside={
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <SectionBadge section={item.section} />
          <PriorityLabel priority={item.priority} />
        </div>
      }
      footer={
        url ? (
          <LinkButton href={url} external variant="ghost" size="sm">
            Ver en BOE
          </LinkButton>
        ) : undefined
      }
      className="flex flex-col"
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 font-mono text-sm">
          {item.boeRef ? (
            <a
              href={`https://www.boe.es/diario_boe/txt.php?id=${encodeURIComponent(item.boeRef)}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Ver en boe.es"
              className="text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
            >
              {item.boeRef} ↗
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          ) : (
            <span className="text-muted">—</span>
          )}
        </p>

        {item.aiSummary && (
          <p className="m-0 rounded-md bg-bg-sunken p-3 text-sm leading-relaxed text-ink-2">{item.aiSummary}</p>
        )}

        <div>
          {affectedCount > 0 ? (
            <LinkButton href={`/matches?regulation=${encodeURIComponent(item.id)}`} variant="secondary" size="sm">
              {affectedCount} {affectedCount === 1 ? 'cliente afectado' : 'clientes afectados'} →
            </LinkButton>
          ) : (
            <span className="text-sm text-muted">0 clientes afectados</span>
          )}
        </div>

        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-rule pt-4 sm:grid-cols-4">
          <Meta label="Publicado">{formatDate(item.publicationDate)}</Meta>
          <Meta label="Vigente">{formatDate(item.effectiveDate)}</Meta>
          <Meta label="Plazo máximo">
            {item.deadline ? (
              <span className={urgent ? 'font-semibold text-accent' : undefined}>
                {formatDate(item.deadline)}
                {urgent && <span className="block text-xs">{left! < 0 ? 'Plazo vencido' : left === 0 ? 'Vence hoy' : 'Menos de 7 días'}</span>}
              </span>
            ) : (
              '—'
            )}
          </Meta>
          <Meta label="Afección">
            {item.affectedSectors.length > 0 ? `CNAE x${item.affectedSectors.length}` : 'Universal'}
          </Meta>
        </dl>
      </div>
    </Card>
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
    <main id="main-content" className="min-h-screen bg-bg text-ink">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          kicker="Edición diaria · BOE"
          title="Archivo normativo"
          description={
            <span aria-live="polite">
              {loading || error
                ? 'Disposiciones del día seleccionado'
                : `${items.length} ${items.length === 1 ? 'disposición' : 'disposiciones'} · ${displayDate}`}
            </span>
          }
        />

        {/* Filters */}
        <Card as="section" aria-label="Filtros" className="mb-8">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <Input
              label="Buscar"
              type="search"
              placeholder="Título, referencia, departamento…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex flex-wrap items-end gap-2">
              <Button onClick={() => shiftDate(-1)} aria-label="Día anterior">←</Button>
              <Input
                label="Fecha"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toISODate(new Date())}
              />
              <Button onClick={() => shiftDate(1)} disabled={isToday} aria-label="Día siguiente">→</Button>
              {!isToday && (
                <Button variant="ghost" onClick={() => setSelectedDate(toISODate(new Date()))}>
                  Hoy
                </Button>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-5 border-t border-rule pt-5 md:grid-cols-3">
            <ChipGroup label="Sección BOE">
              <Chip pressed={sectionFilter === 'all'} onClick={() => setSectionFilter('all')}>Todas</Chip>
              {(['I', 'II', 'III'] as const).map((s) => (
                <Chip key={s} pressed={sectionFilter === s} onClick={() => setSectionFilter(s)} title={SECTION_LABELS[s]}>
                  {s}
                </Chip>
              ))}
            </ChipGroup>

            <ChipGroup label="Tipo">
              <Chip pressed={subvencionesOnly} onClick={() => setSubvencionesOnly((v) => !v)}>
                Subvenciones
              </Chip>
            </ChipGroup>

            <ChipGroup label="Prioridad">
              <Chip pressed={priorityFilter === 'all'} onClick={() => setPriorityFilter('all')}>Todas</Chip>
              {(['alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                <Chip key={p} pressed={priorityFilter === p} onClick={() => setPriorityFilter(p)}>
                  {PRIORITY_META[p].label}
                </Chip>
              ))}
            </ChipGroup>
          </div>
        </Card>

        {/* Content */}
        {loading ? (
          <div role="status">
            <span className="sr-only">Recuperando archivo y analizando texto…</span>
            <div className="grid gap-5 md:grid-cols-2" aria-hidden="true">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i}>
                  <div className="flex flex-col gap-3">
                    <Skeleton width="30%" height={12} />
                    <Skeleton width="85%" height={22} />
                    <Skeleton width="100%" height={56} />
                    <Skeleton width="45%" height={14} />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : error ? (
          <div role="alert">
            <EmptyState
              icon="!"
              title="No se han podido cargar las disposiciones."
              action={<Button variant="primary" onClick={() => loadItems(selectedDate)}>Reintentar</Button>}
            >
              No hemos podido leer los datos de esta fecha, así que no mostramos ninguna lista parcial. Inténtalo de nuevo en unos segundos.
            </EmptyState>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={items.length === 0 ? 'No hay disposiciones para esta fecha' : 'Sin resultados con estos filtros'}
            action={
              items.length > 0 ? (
                <Button onClick={() => { setSearch(''); setSectionFilter('all'); setPriorityFilter('all'); setSubvencionesOnly(false) }}>
                  Limpiar filtros
                </Button>
              ) : undefined
            }
          >
            {items.length === 0
              ? 'El BOE no publica domingos ni festivos. Prueba con otra fecha.'
              : 'Prueba con otro término de búsqueda o amplía los filtros de sección y prioridad.'}
          </EmptyState>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.slice(0, visible).map((item) => (
              <RegulatoryCard key={item.id} item={item} affectedCount={affectedByItem[item.id] ?? 0} />
            ))}
          </div>
        )}
        {!loading && filtered.length > visible && (
          <div className="mt-8 flex flex-col items-center gap-3">
            <span className="font-mono text-xs tracking-wider text-muted">Mostrando {visible} de {filtered.length}</span>
            <Button onClick={() => setVisible((v) => v + PAGE_SIZE)}>Cargar más</Button>
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="font-mono text-xs tracking-wider text-muted">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
