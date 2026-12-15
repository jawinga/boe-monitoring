'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { ClientMatch } from '@/lib/mock-data'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PriorityPill,
  PRIORITY_LABEL,
  SearchInput,
  Skeleton,
  STATUS_LABEL,
  StatusPill,
  Tabs,
  deadlineLabel,
  formatDate,
  plural,
  type Priority,
  type Status,
} from '../_components/ui'

interface MatchPage {
  items: ClientMatch[]
  total: number
  counts: { pendiente: number; en_curso: number; completada: number; descartada: number; overdue: number }
}

type StatusFilter = 'todos' | Status
const STATUSES: Status[] = ['pendiente', 'en_curso', 'completada', 'descartada']

function isStatusFilter(v: string | null): v is StatusFilter {
  return v === 'todos' || STATUSES.includes(v as Status)
}

function clientEmail(m: ClientMatch): string {
  return [
    `Asunto: ${m.regulatoryTitle}`,
    '',
    'Hola,',
    '',
    `Te escribimos porque una novedad publicada en el BOE afecta a ${m.clientName}.`,
    '',
    m.impactSummary ? `Qué cambia para vosotros: ${m.impactSummary}` : '',
    m.requiredAction ? `Qué hay que hacer: ${m.requiredAction}` : '',
    m.deadline ? `Fecha límite: ${formatDate(m.deadline)}` : '',
    '',
    'Quedamos a tu disposición para gestionarlo.',
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n')
}

function Detail({
  match,
  onClose,
  onStatus,
  statusError,
}: {
  match: ClientMatch
  onClose: () => void
  onStatus: (s: Status) => void
  statusError: string | null
}) {
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null)
  const dl = deadlineLabel(match.deadline, match.status)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
  }, [match.id])

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(clientEmail(match))
      setCopied('ok')
    } catch {
      setCopied('error')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Detalle: ${match.clientName}`}>
      <button
        type="button"
        aria-label="Cerrar detalle"
        className="absolute inset-0 cursor-default bg-ve-ink/25"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-full max-w-[520px] flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-ve-line px-7 py-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityPill priority={match.priority} />
              <StatusPill status={match.status} />
            </div>
            <h2 className="mt-3 text-2xl">{match.clientName}</h2>
            <p className="mt-0.5 text-sm text-ve-muted">{match.clientCIF}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium text-ve-muted hover:bg-ve-soft hover:text-ve-ink"
          >
            Cerrar
          </button>
        </div>

        <div className="flex-1 space-y-7 px-7 py-6">
          <section>
            <p className="text-sm font-medium text-ve-muted">Fecha límite</p>
            <p className={`num mt-1 text-3xl font-semibold ${dl.overdue ? 'text-ve-danger' : 'text-ve-ink'}`}>
              {match.deadline ? formatDate(match.deadline) : 'Sin plazo'}
            </p>
            <p className={`text-sm ${dl.overdue ? 'text-ve-danger' : 'text-ve-muted'}`}>{dl.text}</p>
          </section>

          <section>
            <h3 className="text-sm text-ve-muted">Por qué le afecta</h3>
            <p className="mt-1.5 text-[15px] text-ve-ink">
              {match.impactSummary ?? 'Todavía no hay análisis de impacto para esta acción.'}
            </p>
          </section>

          {match.specificObligation && (
            <section>
              <h3 className="text-sm text-ve-muted">Obligación concreta</h3>
              <p className="mt-1.5 text-[15px]">{match.specificObligation}</p>
            </section>
          )}

          <section className="rounded-2xl bg-ve-accent-soft p-5">
            <h3 className="text-sm text-ve-accent-strong">Qué hay que hacer</h3>
            <p className="mt-1.5 text-[15px] text-ve-ink">{match.requiredAction || 'Sin acción definida.'}</p>
          </section>

          {match.nonComplianceRisk && (
            <section>
              <h3 className="text-sm text-ve-muted">Riesgo si no se cumple</h3>
              <p className="mt-1.5 text-[15px]">{match.nonComplianceRisk}</p>
            </section>
          )}

          <section>
            <h3 className="text-sm text-ve-muted">Disposición</h3>
            <p className="mt-1.5 text-[15px] text-ve-ink">{match.regulatoryTitle}</p>
            <p className="mt-1 text-sm text-ve-muted">Responsable: {match.assignedTo || 'Sin asignar'}</p>
            {match.sourceUrl && (
              <a
                href={match.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm font-medium text-ve-accent-strong hover:underline"
              >
                Ver en boe.es
              </a>
            )}
          </section>
        </div>

        <div className="space-y-3 border-t border-ve-line bg-ve-soft/60 px-7 py-5">
          {statusError && (
            <p role="alert" className="rounded-lg bg-ve-danger-soft px-3 py-2 text-sm text-ve-danger">
              {statusError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <Button
                key={s}
                variant={match.status === s ? 'primary' : 'secondary'}
                aria-pressed={match.status === s}
                onClick={() => onStatus(s)}
              >
                {STATUS_LABEL[s]}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={copyEmail}>
              Copiar correo para el cliente
            </Button>
            {copied === 'ok' && <span className="text-sm text-ve-muted" role="status">Copiado</span>}
            {copied === 'error' && (
              <span className="text-sm text-ve-danger" role="alert">No se ha podido copiar</span>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}

function MatchesView() {
  const router = useRouter()
  const params = useSearchParams()
  const initialId = params.get('m')
  const initialStatus = params.get('status')
  const regulationId = params.get('regulation')

  const [status, setStatus] = useState<StatusFilter>(
    isStatusFilter(initialStatus) ? initialStatus : initialId ? 'todos' : 'pendiente',
  )
  const [priority, setPriority] = useState<'todas' | Priority>('todas')
  const [overdueOnly, setOverdueOnly] = useState(params.get('overdue') === '1')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [data, setData] = useState<MatchPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(initialId)
  const [statusError, setStatusError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const q = new URLSearchParams({ limit: '100' })
      if (status !== 'todos') q.set('status', status)
      if (priority !== 'todas') q.set('priority', priority)
      if (overdueOnly) q.set('overdue', '1')
      if (debounced) q.set('q', debounced)
      if (regulationId) q.set('regulation', regulationId)
      const res = await fetch(`/api/matches?${q}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData((await res.json()) as MatchPage)
    } catch {
      setError('No se han podido cargar las acciones.')
    } finally {
      setLoading(false)
    }
  }, [status, priority, overdueOnly, debounced, regulationId])

  useEffect(() => {
    void load()
  }, [load])

  const items = useMemo(() => data?.items ?? [], [data])
  const selected = items.find((m) => m.id === selectedId) ?? null

  const closeDetail = useCallback(() => {
    setSelectedId(null)
    setStatusError(null)
    if (params.get('m')) router.replace('/e/matches')
  }, [params, router])

  async function changeStatus(m: ClientMatch, next: Status) {
    if (next === m.status) return
    const prev = m.status
    setStatusError(null)
    setData((d) =>
      d
        ? {
            ...d,
            items: d.items.map((x) => (x.id === m.id ? { ...x, status: next } : x)),
            counts: { ...d.counts, [prev]: d.counts[prev] - 1, [next]: d.counts[next] + 1 },
          }
        : d,
    )
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: m.id, status: next }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch {
      setStatusError('No se ha podido guardar el cambio de estado. Se ha restaurado el anterior.')
      setData((d) =>
        d
          ? {
              ...d,
              items: d.items.map((x) => (x.id === m.id ? { ...x, status: prev } : x)),
              counts: { ...d.counts, [prev]: d.counts[prev] + 1, [next]: d.counts[next] - 1 },
            }
          : d,
      )
    }
  }

  // Keyboard accelerant: J/K to move, Esc to close. Every action is also clickable.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && selectedId) return closeDetail()
      if (e.key !== 'j' && e.key !== 'k') return
      if (items.length === 0) return
      const idx = items.findIndex((m) => m.id === selectedId)
      const nextIdx = e.key === 'j' ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx === -1 ? 0 : idx - 1)
      setSelectedId(items[nextIdx].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items, selectedId, closeDetail])

  const counts = data?.counts
  const allCount = counts ? counts.pendiente + counts.en_curso + counts.completada + counts.descartada : undefined
  const hasFilters = priority !== 'todas' || overdueOnly || debounced !== '' || !!regulationId

  function clearFilters() {
    setPriority('todas')
    setOverdueOnly(false)
    setSearch('')
    if (regulationId) router.replace('/e/matches')
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Acciones"
        subtitle={
          counts
            ? `${plural(counts.pendiente + counts.en_curso, 'acción abierta', 'acciones abiertas')}${
                counts.overdue ? ` · ${plural(counts.overdue, 'vencida', 'vencidas')}` : ''
              }`
            : 'Qué clientes están afectados y qué hay que hacer'
        }
      />

      <div className="space-y-4">
        <Tabs<StatusFilter>
          label="Filtrar por estado"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'todos', label: 'Todos', count: allCount },
            { value: 'pendiente', label: 'Pendiente', count: counts?.pendiente },
            { value: 'en_curso', label: 'En curso', count: counts?.en_curso },
            { value: 'completada', label: 'Completada', count: counts?.completada },
            { value: 'descartada', label: 'Descartada', count: counts?.descartada },
          ]}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            label="Buscar acciones"
            placeholder="Buscar por cliente, CIF, disposición o responsable"
          />
          <label className="flex items-center gap-2 text-sm text-ve-muted">
            Prioridad
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'todas' | Priority)}
              className="rounded-lg border border-ve-line bg-white px-3 py-2 text-sm text-ve-ink"
            >
              <option value="todas">Todas</option>
              {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ve-body">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
              className="h-4 w-4 accent-[#533AFD]"
            />
            Solo vencidas
          </label>
          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          )}
        </div>
      </div>

      {loading && !data ? (
        <Skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No hay acciones con estos filtros"
          hint={
            hasFilters || status !== 'todos'
              ? 'Prueba con otro estado o limpia los filtros.'
              : 'Cuando el BOE publique algo que afecte a tus clientes, aparecerá aquí.'
          }
          action={
            hasFilters || status !== 'todos' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  clearFilters()
                  setStatus('todos')
                }}
              >
                Ver todas las acciones
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <Card className="divide-y divide-ve-line overflow-hidden">
            {items.map((m) => {
              const dl = deadlineLabel(m.deadline, m.status)
              const active = m.id === selectedId
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  aria-label={`Abrir detalle: ${m.clientName}`}
                  className={`grid w-full cursor-pointer grid-cols-1 items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-ve-soft sm:grid-cols-[1fr_auto] ${
                    active ? 'bg-ve-accent-soft/60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium text-ve-ink">{m.clientName}</p>
                      <span className="shrink-0 text-xs text-ve-muted">{m.clientCIF}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ve-body">{m.requiredAction || m.regulatoryTitle}</p>
                    <p className="mt-0.5 truncate text-xs text-ve-muted">{m.regulatoryTitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className={`text-sm font-medium ${dl.overdue ? 'text-ve-danger' : 'text-ve-body'}`}>
                      {dl.text}
                    </span>
                    <PriorityPill priority={m.priority} />
                    <StatusPill status={m.status} />
                  </div>
                </button>
              )
            })}
          </Card>
          <p className="mt-3 text-sm text-ve-muted">
            {data && data.total > items.length
              ? `Mostrando ${items.length} de ${plural(data.total, 'acción', 'acciones')}. Afina con los filtros para ver el resto.`
              : plural(items.length, 'acción', 'acciones')}
            {' · '}Atajos opcionales: J / K para moverte, Esc para cerrar.
          </p>
        </div>
      )}

      {selectedId && !selected && !loading && !error && (
        <p role="status" className="text-sm text-ve-muted">
          La acción seleccionada no aparece con los filtros actuales.
        </p>
      )}

      {selected && (
        <Detail
          match={selected}
          onClose={closeDetail}
          onStatus={(s) => void changeStatus(selected, s)}
          statusError={statusError}
        />
      )}
    </div>
  )
}

export default function MatchesPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <MatchesView />
    </Suspense>
  )
}
