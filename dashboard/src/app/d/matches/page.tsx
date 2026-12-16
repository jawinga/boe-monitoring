'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { ClientMatch, Priority } from '@/lib/mock-data'
import {
  ALL_STATUSES,
  PRIORITY_LABELS,
  STATUS_BY_KEY,
  STATUS_LABELS,
  buildClientEmail,
  isOpen,
  isOverdue,
  isTypingTarget,
  longDate,
  nextFriday,
  relativeDays,
  shortDate,
  type MatchStatus,
} from '@/lib/midnight'
import { ErrorPanel, EmptyPanel, Kbd, PageHeader, PriorityIcon, SkeletonRows, StatusIcon } from '@/components/midnight/ui'
import { usePageActions, useMidnight, type MidnightAction } from '@/components/midnight/context'

const PAGE_SIZE = 50

type SortKey = 'priority' | 'client' | 'deadline' | 'assigned' | 'status'
type Counts = { pendiente: number; en_curso: number; completada: number; descartada: number; overdue: number }
const EMPTY_COUNTS: Counts = { pendiente: 0, en_curso: 0, completada: 0, descartada: 0, overdue: 0 }

interface Filters {
  scope: 'team' | 'mine'
  status: 'all' | MatchStatus
  priority: 'all' | Priority
  overdueOnly: boolean
  openOnly: boolean
  search: string
}
const DEFAULT_FILTERS: Filters = { scope: 'team', status: 'all', priority: 'all', overdueOnly: false, openOnly: false, search: '' }

interface CurrentUser {
  email: string
  fullName: string | null
}

interface Toast {
  kind: 'ok' | 'error'
  text: string
}

function firstName(n: string): string {
  return n.split(' ')[0] || '—'
}

export default function MidnightMatches() {
  const router = useRouter()
  const { paletteOpen, helpOpen } = useMidnight()

  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [regulationFilter, setRegulationFilter] = useState<string | null>(null)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [hydrated, setHydrated] = useState(false)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [sort, setSort] = useState<SortKey>('priority')
  const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [mobileDetail, setMobileDetail] = useState(false)
  const [showDraft, setShowDraft] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const requestId = useRef(0)
  const deepMatch = useRef<string | null>(null)

  const patch = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }))

  // ---- Initial state from the URL (deep links from the home page and the archive)
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search)
    const status = qs.get('status')
    const next: Partial<Filters> = {}
    if (status && (ALL_STATUSES as string[]).includes(status)) next.status = status as MatchStatus
    if (qs.get('overdue') === '1') next.overdueOnly = true
    if (qs.get('open') === '1') next.openOnly = true
    if (qs.get('q')) next.search = qs.get('q') ?? ''
    setFilters((f) => ({ ...f, ...next }))
    setRegulationFilter(qs.get('regulation'))
    const s = qs.get('sort')
    if (s && ['priority', 'client', 'deadline', 'assigned', 'status'].includes(s)) setSort(s as SortKey)
    deepMatch.current = qs.get('match')
    setHydrated(true)

    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCurrentUser((d as CurrentUser | null) ?? { email: '', fullName: null }))
      .catch(() => setCurrentUser({ email: '', fullName: null }))
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search), 250)
    return () => clearTimeout(t)
  }, [filters.search])

  useEffect(() => {
    if (!toast || toast.kind === 'error') return
    const t = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const myIds = useMemo(
    () => [currentUser?.fullName, currentUser?.email].filter((v): v is string => !!v && !!v.trim()),
    [currentUser],
  )
  const waitingForUser = filters.scope === 'mine' && !currentUser

  const buildUrl = useCallback(
    (page: number) => {
      const effSort = filters.scope === 'mine' && sort === 'priority' ? 'deadline' : sort
      const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort: effSort, dir })
      if (filters.status !== 'all') qs.set('status', filters.status)
      if (filters.priority !== 'all') qs.set('priority', filters.priority)
      if (debouncedSearch) qs.set('q', debouncedSearch)
      if (regulationFilter) qs.set('regulation', regulationFilter)
      if (filters.overdueOnly) qs.set('overdue', '1')
      if (filters.openOnly || filters.scope === 'mine') qs.set('open', '1')
      if (filters.scope === 'mine') for (const a of myIds) qs.append('assignee', a)
      return `/api/matches?${qs}`
    },
    [filters, sort, dir, debouncedSearch, regulationFilter, myIds],
  )

  const load = useCallback(
    async (append = false) => {
      if (!hydrated || waitingForUser) return
      if (filters.scope === 'mine' && myIds.length === 0) {
        setMatches([])
        setTotal(0)
        setCounts(EMPTY_COUNTS)
        setError('No se ha podido identificar tu usuario, así que no se puede filtrar «Mis acciones».')
        setLoading(false)
        return
      }
      const id = ++requestId.current
      if (append) setLoadingMore(true)
      else setError(null)
      try {
        const page = append ? Math.floor(matches.length / PAGE_SIZE) + 1 : 1
        const res = await fetch(buildUrl(page))
        if (id !== requestId.current) return
        if (res.status === 401) {
          router.push('/login')
          return
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        const items: ClientMatch[] = data.items ?? []
        setMatches((prev) => (append ? [...prev, ...items.filter((i) => !prev.some((p) => p.id === i.id))] : items))
        setTotal(data.total ?? items.length)
        setCounts(data.counts ?? EMPTY_COUNTS)
        if (!append) setSelected(new Set())
      } catch (e) {
        if (id !== requestId.current) return
        const msg = e instanceof Error ? e.message : 'Error desconocido'
        if (append) setToast({ kind: 'error', text: `No se han podido cargar más acciones (${msg}).` })
        else setError(`No se han podido cargar las acciones (${msg}).`)
      } finally {
        if (id === requestId.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hydrated, waitingForUser, filters.scope, myIds, buildUrl, router, matches.length],
  )

  // Reload when the query changes (not when the page count grows)
  const queryKey = hydrated && !waitingForUser ? buildUrl(1) : null
  useEffect(() => {
    if (queryKey) void load(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey])

  // Focus: deep-linked match first, otherwise the first row
  useEffect(() => {
    if (loading) return
    if (deepMatch.current) {
      const target = matches.find((m) => m.id === deepMatch.current)
      deepMatch.current = null
      if (target) {
        setFocusedId(target.id)
        setMobileDetail(true)
        return
      }
    }
    setFocusedId((cur) => (cur && matches.some((m) => m.id === cur) ? cur : matches[0]?.id ?? null))
  }, [loading, matches])

  const focused = matches.find((m) => m.id === focusedId) ?? null

  // ---- Mutations -----------------------------------------------------------
  function bumpCounts(m: ClientMatch, to: MatchStatus) {
    setCounts((c) => {
      const next = { ...c, [m.status]: Math.max(0, c[m.status] - 1), [to]: c[to] + 1 }
      if (isOverdue(m.deadline, m.status) && !isOpen(to)) next.overdue = Math.max(0, c.overdue - 1)
      if (!isOverdue(m.deadline, m.status) && isOverdue(m.deadline, to)) next.overdue = c.overdue + 1
      return next
    })
  }

  function advanceFrom(id: string, list: ClientMatch[]) {
    const i = list.findIndex((m) => m.id === id)
    setFocusedId((list[i + 1] ?? list[i - 1])?.id ?? null)
  }

  async function setStatus(id: string, status: MatchStatus) {
    const m = matches.find((x) => x.id === id)
    if (!m || m.status === status) return
    bumpCounts(m, status)
    const leavesView = filters.status !== 'all' && filters.status !== status
    if (leavesView) {
      if (focusedId === id) advanceFrom(id, matches)
      setMatches((prev) => prev.filter((x) => x.id !== id))
      setTotal((t) => Math.max(0, t - 1))
    } else {
      setMatches((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)))
    }
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setToast({ kind: 'ok', text: `${m.clientName} → ${STATUS_LABELS[status]}` })
    } catch (e) {
      setToast({ kind: 'error', text: `No se ha guardado el cambio de estado (${e instanceof Error ? e.message : 'error'}). Se recarga la lista.` })
      void load(false)
    }
  }

  async function snooze(id: string) {
    const m = matches.find((x) => x.id === id)
    if (!m) return
    const until = nextFriday()
    if (focusedId === id) advanceFrom(id, matches)
    setMatches((prev) => prev.filter((x) => x.id !== id))
    setTotal((t) => Math.max(0, t - 1))
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id], action: 'snooze', until }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setToast({ kind: 'ok', text: `Pospuesta hasta el ${longDate(until)}` })
    } catch (e) {
      setToast({ kind: 'error', text: `No se ha podido posponer (${e instanceof Error ? e.message : 'error'}). Se recarga la lista.` })
      void load(false)
    }
  }

  async function bulk(payload: Record<string, unknown>, okText: string) {
    if (selected.size === 0) return
    setBusy(true)
    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...selected], ...payload }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setToast({ kind: 'ok', text: okText })
      await load(false)
    } catch (e) {
      setToast({ kind: 'error', text: `No se ha aplicado el cambio a la selección (${e instanceof Error ? e.message : 'error'}).` })
    } finally {
      setBusy(false)
    }
  }

  async function copyEmail(m: ClientMatch) {
    try {
      await navigator.clipboard.writeText(buildClientEmail(m))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setToast({ kind: 'error', text: 'El navegador no permite copiar. Selecciona el borrador y cópialo a mano.' })
      setShowDraft(true)
    }
  }

  function move(delta: number) {
    if (matches.length === 0) return
    const i = matches.findIndex((m) => m.id === focusedId)
    const n = i === -1 ? (delta > 0 ? 0 : matches.length - 1) : Math.min(matches.length - 1, Math.max(0, i + delta))
    setFocusedId(matches[n].id)
    document.getElementById(`m-${matches[n].id}`)?.scrollIntoView({ block: 'nearest' })
  }

  function toggleSort(key: SortKey) {
    if (key === sort) setDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSort(key)
      setDir('asc')
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // ---- Keyboard (accelerant only: every action below also has a button) ----
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (paletteOpen || helpOpen) return
      if (e.key === 'Escape') {
        if (mobileDetail) setMobileDetail(false)
        else if (document.activeElement === searchRef.current) searchRef.current?.blur()
        return
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'j') move(1)
      else if (k === 'k') move(-1)
      else if (k === 'enter' && focusedId && !(e.target as HTMLElement).closest('button, a')) setMobileDetail(true)
      else if (k === 'x' && focusedId) toggleSelect(focusedId)
      else if (k === 'h' && focusedId) void snooze(focusedId)
      else if (e.key === '/') searchRef.current?.focus()
      else if (STATUS_BY_KEY[e.key] && focusedId) void setStatus(focusedId, STATUS_BY_KEY[e.key])
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ---- ⌘K actions ------------------------------------------------------------
  const actions: MidnightAction[] = [
    ...(focused
      ? [
          ...ALL_STATUSES.map((s, i) => ({
            id: `st-${s}`,
            label: `Marcar como ${STATUS_LABELS[s]}`,
            hint: String(i + 1),
            group: 'Acción seleccionada',
            onSelect: () => void setStatus(focused.id, s),
          })),
          { id: 'snooze', label: 'Posponer hasta el viernes', hint: 'H', group: 'Acción seleccionada', onSelect: () => void snooze(focused.id) },
          { id: 'copy', label: 'Copiar correo para el cliente', group: 'Acción seleccionada', onSelect: () => void copyEmail(focused) },
          ...(focused.sourceUrl
            ? [{ id: 'boe', label: 'Abrir en boe.es', group: 'Acción seleccionada', onSelect: () => window.open(focused.sourceUrl ?? '', '_blank', 'noopener,noreferrer') }]
            : []),
        ]
      : []),
    { id: 'f-all', label: 'Ver todas las acciones', group: 'Filtros', onSelect: () => { setRegulationFilter(null); setFilters(DEFAULT_FILTERS) } },
    { id: 'f-mine', label: 'Ver mis acciones', group: 'Filtros', onSelect: () => setFilters({ ...DEFAULT_FILTERS, scope: 'mine' }) },
    { id: 'f-pend', label: 'Filtrar: Pendiente', group: 'Filtros', onSelect: () => patch({ status: 'pendiente' }) },
    { id: 'f-over', label: 'Filtrar: vencidas', group: 'Filtros', onSelect: () => patch({ overdueOnly: true }) },
    ...matches.slice(0, 40).map((m) => ({
      id: `go-${m.id}`,
      label: `${m.clientName} · ${m.regulatoryTitle.slice(0, 60)}`,
      group: 'Ir a',
      onSelect: () => setFocusedId(m.id),
    })),
  ]
  usePageActions(actions)

  const anyFilter =
    filters.status !== 'all' || filters.priority !== 'all' || filters.overdueOnly || filters.openOnly || filters.scope === 'mine' || !!filters.search || !!regulationFilter

  const allSelected = matches.length > 0 && matches.every((m) => selected.has(m.id))
  const sortMark = (k: SortKey) => (sort === k ? (dir === 'asc' ? ' ↑' : ' ↓') : '')

  const tabs: { key: Filters['status']; label: string; n: number | null }[] = [
    { key: 'all', label: 'Todos', n: counts.pendiente + counts.en_curso + counts.completada + counts.descartada },
    { key: 'pendiente', label: 'Pendiente', n: counts.pendiente },
    { key: 'en_curso', label: 'En curso', n: counts.en_curso },
    { key: 'completada', label: 'Completada', n: counts.completada },
    { key: 'descartada', label: 'Descartada', n: counts.descartada },
  ]

  return (
    <>
      <PageHeader title="Acciones" meta={loading ? 'cargando…' : `${matches.length} de ${total}`}>
        <button onClick={() => setFilters({ ...DEFAULT_FILTERS, scope: filters.scope === 'mine' ? 'team' : 'mine' })} className="m-btn" aria-pressed={filters.scope === 'mine'}>
          Mis acciones
        </button>
        <button onClick={() => patch({ overdueOnly: !filters.overdueOnly })} className="m-btn" aria-pressed={filters.overdueOnly}>
          Vencidas <span className="m-mono text-[11px] text-[var(--m-text-3)]">{counts.overdue}</span>
        </button>
      </PageHeader>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-1 gap-y-2 border-b border-[var(--m-border)] px-3 py-1.5">
        <div role="tablist" aria-label="Estado" className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={filters.status === t.key}
              onClick={() => patch({ status: t.key })}
              className="m-btn m-btn-ghost"
              data-active={filters.status === t.key}
            >
              {t.key !== 'all' && <StatusIcon status={t.key} size={12} />}
              {t.label}
              <span className="m-mono text-[11px] text-[var(--m-text-3)]">{t.n}</span>
            </button>
          ))}
        </div>
        <select
          aria-label="Prioridad"
          value={filters.priority}
          onChange={(e) => patch({ priority: e.target.value as Filters['priority'] })}
          className="m-input ml-1 !w-auto"
        >
          <option value="all">Prioridad: todas</option>
          {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>
        <div className="relative ml-auto w-full sm:w-[240px]">
          <input
            ref={searchRef}
            value={filters.search}
            onChange={(e) => patch({ search: e.target.value })}
            placeholder="Buscar cliente, CIF, norma…"
            aria-label="Buscar acciones"
            className="m-input pr-8"
          />
          <span className="pointer-events-none absolute right-2 top-1.5"><Kbd>/</Kbd></span>
        </div>
        {anyFilter && (
          <button onClick={() => { setRegulationFilter(null); setFilters(DEFAULT_FILTERS) }} className="m-btn m-btn-ghost">
            Quitar filtros
          </button>
        )}
      </div>

      {regulationFilter && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--m-border)] bg-[var(--m-accent-soft)] px-4 py-1.5 text-[12px]">
          Mostrando solo las acciones de una norma.
          <button onClick={() => setRegulationFilter(null)} className="text-[var(--m-accent)] hover:underline">Ver todas</button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--m-border)] bg-[var(--m-raised)] px-4 py-1.5" role="region" aria-label="Acciones en lote">
          <span className="m-mono text-[12px]">{selected.size} {selected.size === 1 ? 'seleccionada' : 'seleccionadas'}</span>
          {ALL_STATUSES.map((s) => (
            <button key={s} disabled={busy} onClick={() => bulk({ action: 'status', status: s }, `${selected.size} → ${STATUS_LABELS[s]}`)} className="m-btn">
              <StatusIcon status={s} size={12} /> {STATUS_LABELS[s]}
            </button>
          ))}
          <button disabled={busy} onClick={() => bulk({ action: 'snooze', until: nextFriday() }, `Pospuestas hasta el ${longDate(nextFriday())}`)} className="m-btn">
            Posponer hasta el viernes
          </button>
          <button onClick={() => setSelected(new Set())} className="m-btn m-btn-ghost ml-auto">Cancelar</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Queue */}
        <section className="flex min-w-0 flex-1 flex-col lg:border-r lg:border-[var(--m-border)]" aria-label="Cola de acciones">
          <div className="m-label flex h-7 shrink-0 items-center gap-3 border-b border-[var(--m-border)] px-4">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? new Set() : new Set(matches.map((m) => m.id)))}
              aria-label="Seleccionar todas las acciones visibles"
              className="h-3 w-3 accent-[var(--m-accent)]"
            />
            <button onClick={() => toggleSort('priority')} className="w-[26px] text-left hover:text-[var(--m-text)]" title="Ordenar por prioridad">P{sortMark('priority')}</button>
            <button onClick={() => toggleSort('status')} className="w-[14px] text-left hover:text-[var(--m-text)]" title="Ordenar por estado">E{sortMark('status')}</button>
            <button onClick={() => toggleSort('client')} className="w-[26%] min-w-[96px] text-left hover:text-[var(--m-text)]">Cliente{sortMark('client')}</button>
            <span className="min-w-0 flex-1">Qué hacer</span>
            <button onClick={() => toggleSort('assigned')} className="hidden w-[64px] text-left hover:text-[var(--m-text)] sm:block">Resp.{sortMark('assigned')}</button>
            <button onClick={() => toggleSort('deadline')} className="w-[74px] text-right hover:text-[var(--m-text)]">Plazo{sortMark('deadline')}</button>
          </div>

          <div
            className="min-h-0 flex-1 overflow-y-auto"
            role="listbox"
            aria-label="Acciones"
            aria-activedescendant={focusedId ? `m-${focusedId}` : undefined}
          >
            {loading ? (
              <SkeletonRows />
            ) : error ? (
              <ErrorPanel title="No se ha podido cargar la cola" detail={error} onRetry={() => { setLoading(true); void load(false) }} />
            ) : matches.length === 0 ? (
              <EmptyPanel
                title={anyFilter ? 'Ninguna acción coincide con estos filtros' : 'No hay acciones'}
                detail={anyFilter ? 'Prueba a quitar algún filtro.' : 'Cuando el cruce encuentre normas que afecten a tus clientes aparecerán aquí.'}
              >
                {anyFilter && (
                  <button onClick={() => { setRegulationFilter(null); setFilters(DEFAULT_FILTERS) }} className="m-btn">Quitar filtros</button>
                )}
              </EmptyPanel>
            ) : (
              <>
                {matches.map((m) => {
                  const over = isOverdue(m.deadline, m.status)
                  const done = !isOpen(m.status)
                  const isFocus = m.id === focusedId
                  return (
                    <div
                      key={m.id}
                      id={`m-${m.id}`}
                      role="option"
                      aria-selected={isFocus}
                      data-match-id={m.id}
                      onClick={() => { setFocusedId(m.id); setMobileDetail(true) }}
                      className={`m-row flex h-9 cursor-pointer items-center gap-3 px-4 ${isFocus ? 'm-row-focus' : 'm-row-hover'} ${done ? 'opacity-60' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(m.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelect(m.id)}
                        aria-label={`Seleccionar ${m.clientName}`}
                        className="h-3 w-3 accent-[var(--m-accent)]"
                      />
                      <span className="w-[26px]"><PriorityIcon priority={m.priority} /></span>
                      <span className="w-[14px]" title={STATUS_LABELS[m.status]}><StatusIcon status={m.status} /></span>
                      <span className="w-[26%] min-w-[96px] shrink-0 truncate text-[13px]">{m.clientName}</span>
                      <span className={`min-w-0 flex-1 truncate text-[13px] ${m.status === 'descartada' ? 'line-through' : ''} text-[var(--m-text-2)]`}>
                        {m.requiredAction || m.regulatoryTitle}
                      </span>
                      <span className="hidden w-[64px] truncate text-[12px] text-[var(--m-text-3)] sm:block" title={m.assignedTo}>{firstName(m.assignedTo)}</span>
                      <span className={`m-mono w-[74px] text-right text-[11.5px] ${over ? 'text-[var(--m-danger)]' : 'text-[var(--m-text-2)]'}`}>
                        {shortDate(m.deadline)}
                      </span>
                    </div>
                  )
                })}
                {matches.length < total && (
                  <div className="flex justify-center p-3">
                    <button onClick={() => void load(true)} disabled={loadingMore} className="m-btn">
                      {loadingMore ? 'Cargando…' : `Cargar más (${total - matches.length} restantes)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer hints — clickable equivalents live in the detail panel */}
          <div className="hidden h-8 shrink-0 items-center gap-4 border-t border-[var(--m-border)] px-4 text-[11px] text-[var(--m-text-3)] md:flex">
            <span className="flex items-center gap-1"><Kbd>J</Kbd><Kbd>K</Kbd> mover</span>
            <span className="flex items-center gap-1"><Kbd>1</Kbd>–<Kbd>4</Kbd> estado</span>
            <span className="flex items-center gap-1"><Kbd>H</Kbd> posponer</span>
            <span className="flex items-center gap-1"><Kbd>X</Kbd> seleccionar</span>
            <span className="ml-auto flex items-center gap-1"><Kbd>⌘K</Kbd> comandos</span>
          </div>
        </section>

        {/* Detail */}
        <aside
          aria-label="Detalle de la acción"
          className={`${mobileDetail ? 'fixed inset-0 z-40 flex' : 'hidden lg:flex'} w-full flex-col bg-[var(--m-bg)] lg:static lg:w-[460px] lg:shrink-0`}
        >
          {focused ? (
            <Detail
              m={focused}
              showDraft={showDraft}
              copied={copied}
              onToggleDraft={() => setShowDraft((s) => !s)}
              onStatus={(s) => void setStatus(focused.id, s)}
              onSnooze={() => void snooze(focused.id)}
              onCopy={() => void copyEmail(focused)}
              onClose={() => setMobileDetail(false)}
            />
          ) : (
            <div className="m-auto max-w-[240px] text-center text-[12px] text-[var(--m-text-3)]">
              {loading ? 'Cargando…' : 'Selecciona una acción para ver por qué afecta al cliente, qué hay que hacer y hasta cuándo.'}
            </div>
          )}
        </aside>
      </div>

      {toast && (
        <div
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-4 left-1/2 z-[80] flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-md border bg-[var(--m-panel)] px-3 py-2 text-[12.5px] ${toast.kind === 'error' ? 'border-[var(--m-text)] text-[var(--m-text)]' : 'border-[var(--m-border-strong)]'}`}
        >
          {toast.kind === 'error' && <span className="font-semibold text-[var(--m-error)]">Error</span>}
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="text-[var(--m-text-3)] hover:text-[var(--m-text)]" aria-label="Cerrar aviso">✕</button>
        </div>
      )}
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-[var(--m-border)] px-5 py-3">
      <h3 className="m-label mb-1.5">{label}</h3>
      {children}
    </section>
  )
}

function Detail({
  m,
  showDraft,
  copied,
  onToggleDraft,
  onStatus,
  onSnooze,
  onCopy,
  onClose,
}: {
  m: ClientMatch
  showDraft: boolean
  copied: boolean
  onToggleDraft: () => void
  onStatus: (s: MatchStatus) => void
  onSnooze: () => void
  onCopy: () => void
  onClose: () => void
}) {
  const over = isOverdue(m.deadline, m.status)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start gap-3 border-b border-[var(--m-border)] px-5 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="m-serif truncate text-[18px] font-medium">{m.clientName}</h2>
          <p className="m-mono mt-0.5 text-[11px] text-[var(--m-text-3)]">{m.clientCIF} · prioridad {PRIORITY_LABELS[m.priority].toLowerCase()}</p>
        </div>
        <PriorityIcon priority={m.priority} />
        <button onClick={onClose} className="m-btn m-btn-ghost lg:hidden" aria-label="Cerrar detalle">Cerrar <Kbd>Esc</Kbd></button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Status — buttons first, number keys as accelerant */}
        <div className="flex flex-wrap gap-1 border-b border-[var(--m-border)] px-5 py-3" role="group" aria-label="Estado">
          {ALL_STATUSES.map((s, i) => (
            <button key={s} onClick={() => onStatus(s)} aria-pressed={m.status === s} className="m-btn">
              <StatusIcon status={s} size={12} /> {STATUS_LABELS[s]} <Kbd>{i + 1}</Kbd>
            </button>
          ))}
        </div>

        {isOpen(m.status) && (
          <div className="border-b border-[var(--m-border)] px-5 py-2.5">
            <Link href={`/g?match=${m.id}`} className="m-btn">Revisar como carta en La Mesa →</Link>
          </div>
        )}

        <Field label="Por qué le afecta">
          {m.impactSummary ? (
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{m.impactSummary}</p>
          ) : (
            <p className="text-[13px] text-[var(--m-text-3)]">No hay explicación de impacto registrada para esta coincidencia.</p>
          )}
        </Field>

        <Field label="Qué hacer">
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{m.requiredAction || '—'}</p>
        </Field>

        <div className="grid grid-cols-2 border-b border-[var(--m-border)]">
          <div className="border-r border-[var(--m-border)] px-5 py-3">
            <h3 className="m-label mb-1">Plazo</h3>
            <p className={`m-mono text-[13px] ${over ? 'text-[var(--m-danger)]' : ''}`}>{longDate(m.deadline)}</p>
            {m.deadline && <p className="m-mono text-[11px] text-[var(--m-text-3)]">{relativeDays(m.deadline)}{over ? ' · vencida' : ''}</p>}
          </div>
          <div className="px-5 py-3">
            <h3 className="m-label mb-1">Responsable</h3>
            <p className="text-[13px]">{m.assignedTo || 'Sin asignar'}</p>
          </div>
        </div>

        {m.specificObligation && (
          <Field label="Obligación específica">
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--m-text-2)]">{m.specificObligation}</p>
          </Field>
        )}
        {m.nonComplianceRisk && (
          <Field label="Riesgo de incumplimiento">
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--m-text-2)]">{m.nonComplianceRisk}</p>
          </Field>
        )}

        <Field label="Norma">
          <p className="text-[13px] leading-snug">{m.regulatoryTitle}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {m.sourceUrl ? (
              <a href={m.sourceUrl} target="_blank" rel="noopener noreferrer" className="m-btn">Ver en boe.es ↗</a>
            ) : (
              <span className="text-[12px] text-[var(--m-text-3)]">Sin enlace a boe.es disponible.</span>
            )}
            <Link href={`/d/matches?regulation=${m.regulatoryItemId}`} className="m-btn">Otros clientes con esta norma</Link>
          </div>
        </Field>

        <Field label="Borrador para el cliente">
          <div className="flex gap-2">
            <button onClick={onCopy} className="m-btn m-btn-primary">{copied ? 'Copiado ✓' : 'Copiar correo'}</button>
            <button onClick={onToggleDraft} className="m-btn" aria-expanded={showDraft}>{showDraft ? 'Ocultar borrador' : 'Ver borrador'}</button>
          </div>
          {showDraft && (
            <pre className="m-mono mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-[5px] border border-[var(--m-border)] bg-[var(--m-panel)] p-3 text-[11.5px] leading-relaxed text-[var(--m-text-2)]">
              {buildClientEmail(m)}
            </pre>
          )}
        </Field>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-[var(--m-border)] px-5 py-2.5">
        <button onClick={onSnooze} className="m-btn">Posponer hasta el viernes <Kbd>H</Kbd></button>
        <span className="m-mono ml-auto text-[11px] text-[var(--m-text-3)]">{STATUS_LABELS[m.status]}</span>
      </div>
    </div>
  )
}
