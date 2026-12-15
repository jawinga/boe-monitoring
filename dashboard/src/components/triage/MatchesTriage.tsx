'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import PriorityBadge from '@/components/PriorityBadge'
import MatchDetail from './MatchDetail'
import type { ClientMatch } from '@/lib/mock-data'
import {
  ALL_STATUSES,
  BUILT_IN_VIEWS,
  DEFAULT_FILTERS,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  STATUS_KEYS,
  STATUS_LABELS,
  daysUntil,
  deadlineLabel,
  filtersEqual,
  fold,
  formatDate,
  isMine,
  isOpen,
  isOverdue,
  isTypingTarget,
  pluralActions,
  readSnooze,
  readViews,
  snoozeUntil,
  writeSnooze,
  writeViews,
  type MatchStatus,
  type SavedView,
  type SnoozeMap,
  type ViewFilters,
} from '@/lib/triage'

type SortKey = 'urgencia' | 'cliente' | 'disposicion' | 'prioridad' | 'plazo' | 'responsable' | 'estado'
type SortState = { key: SortKey; dir: 'asc' | 'desc' }
type ViewMode = 'lista' | 'tabla'

const STATUS_CHIP: Record<MatchStatus, string> = {
  pendiente: 'border-accent-warning text-accent-warning bg-accent-warning-bg',
  en_curso: 'border-text-primary bg-text-primary text-bg-elevated',
  completada: 'border-accent-success text-accent-success bg-accent-success-bg',
  descartada: 'border-border-light border-dashed text-text-muted bg-transparent',
}

function StatusChip({ status }: { status: MatchStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${STATUS_CHIP[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}

function urgencyScore(m: ClientMatch): number {
  // Lower sorts first: overdue → priority → deadline → no deadline
  const overdue = isOverdue(m) ? 0 : 1
  const deadline = m.deadline ? daysUntil(m.deadline) : 99999
  return overdue * 1e9 + PRIORITY_RANK[m.priority] * 1e6 + Math.max(deadline, -9999) + 10000
}

function compare(a: ClientMatch, b: ClientMatch, key: SortKey): number {
  switch (key) {
    case 'urgencia': return urgencyScore(a) - urgencyScore(b)
    case 'cliente': return a.clientName.localeCompare(b.clientName, 'es')
    case 'disposicion': return a.regulatoryTitle.localeCompare(b.regulatoryTitle, 'es')
    case 'prioridad': return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    case 'plazo': return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
    case 'responsable': return a.assignedTo.localeCompare(b.assignedTo, 'es')
    case 'estado': return ALL_STATUSES.indexOf(a.status) - ALL_STATUSES.indexOf(b.status)
  }
}

export default function MatchesTriage({ me }: { me: { fullName: string | null; email: string } }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [filters, setFilters] = useState<ViewFilters>(DEFAULT_FILTERS)
  const [sort, setSort] = useState<SortState>({ key: 'urgencia', dir: 'asc' })
  const [mode, setMode] = useState<ViewMode>('lista')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detailOpen, setDetailOpen] = useState(false)
  const [snooze, setSnooze] = useState<SnoozeMap>({})
  const [snoozeTargets, setSnoozeTargets] = useState<string[] | null>(null)
  const [customViews, setCustomViews] = useState<SavedView[]>([])
  const [savingView, setSavingView] = useState(false)
  const [newViewName, setNewViewName] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)

  const searchRef = useRef<HTMLInputElement>(null)
  const lastIndexRef = useRef(0)

  // ── Load ───────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const res = await fetch('/api/matches')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setMatches(Array.isArray(data) ? data : data.matches ?? [])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    setSnooze(readSnooze())
    setCustomViews(readViews())
    const savedMode = window.localStorage.getItem('opeflux.triage.mode')
    if (savedMode === 'tabla' || savedMode === 'lista') setMode(savedMode)
  }, [])

  const allViews = useMemo(() => [...BUILT_IN_VIEWS, ...customViews], [customViews])

  // Deep links: ?view=<id>, ?status=<s>, ?match=<id> (also used by the Cmd+K palette)
  const paramsKey = searchParams.toString()
  useEffect(() => {
    if (loading) return
    const params = new URLSearchParams(paramsKey)
    const viewId = params.get('view')
    const status = params.get('status')
    const matchId = params.get('match')
    const searchParam = params.get('search')
    if (searchParam) {
      setFilters({ ...DEFAULT_FILTERS, search: searchParam })
    } else if (viewId) {
      const v = allViews.find((x) => x.id === viewId)
      if (v) setFilters(v.filters)
    } else if (status && (ALL_STATUSES as string[]).includes(status)) {
      setFilters({ ...DEFAULT_FILTERS, status: status as MatchStatus })
    }
    if (matchId && matches.some((m) => m.id === matchId)) {
      if (!viewId && !status) setFilters(DEFAULT_FILTERS)
      setActiveId(matchId)
      setDetailOpen(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, loading])

  // ── Derived data ───────────────────────────────────────────────────────────
  const visible = useMemo(() => {
    const q = fold(filters.search)
    const list = matches.filter((m) => {
      const snoozed = !!snooze[m.id]
      if (filters.snoozedOnly ? !snoozed : snoozed) return false
      if (filters.status !== 'all' && m.status !== filters.status) return false
      if (filters.priority !== 'all' && m.priority !== filters.priority) return false
      if (filters.mine && !isMine(m, me)) return false
      if (filters.overdueOnly && !isOverdue(m)) return false
      if (q) {
        const hay = fold([m.clientName, m.clientCIF, m.regulatoryTitle, m.requiredAction, m.assignedTo].join(' '))
        if (!hay.includes(q)) return false
      }
      return true
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => dir * compare(a, b, sort.key))
  }, [matches, filters, snooze, sort, me])

  const counts = useMemo(() => {
    const live = matches.filter((m) => !snooze[m.id])
    return {
      pendientes: live.filter((m) => m.status === 'pendiente').length,
      enCurso: live.filter((m) => m.status === 'en_curso').length,
      vencidas: live.filter(isOverdue).length,
      aplazadas: matches.filter((m) => snooze[m.id]).length,
      mias: live.filter((m) => isOpen(m) && isMine(m, me)).length,
    }
  }, [matches, snooze, me])

  const activeIndex = visible.findIndex((m) => m.id === activeId)
  const active = activeIndex >= 0 ? visible[activeIndex] : null
  if (activeIndex >= 0) lastIndexRef.current = activeIndex

  // Keep the cursor on a visible row (e.g. after an item leaves the filtered view)
  useEffect(() => {
    if (loading || visible.length === 0) return
    if (!visible.some((m) => m.id === activeId)) {
      setActiveId(visible[Math.min(lastIndexRef.current, visible.length - 1)].id)
    }
  }, [visible, activeId, loading])

  useEffect(() => {
    if (!activeId) return
    document.getElementById(`row-${activeId}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  // ── Actions ────────────────────────────────────────────────────────────────
  const applyStatus = useCallback(async (ids: string[], status: MatchStatus) => {
    const targets = matches.filter((m) => ids.includes(m.id) && m.status !== status)
    if (targets.length === 0) return
    const previous = new Map(targets.map((m) => [m.id, m.status]))
    setActionError(null)
    setMatches((prev) => prev.map((m) => (previous.has(m.id) ? { ...m, status } : m)))

    const results = await Promise.allSettled(
      targets.map(async (m) => {
        const res = await fetch('/api/matches', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: m.id, status }),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return m.id
      }),
    )
    const failed = targets.filter((_, i) => results[i].status === 'rejected').map((m) => m.id)
    if (failed.length > 0) {
      setMatches((prev) => prev.map((m) => (failed.includes(m.id) ? { ...m, status: previous.get(m.id)! } : m)))
      setActionError(
        `No se ha podido cambiar el estado de ${pluralActions(failed.length)}. Se han restaurado a su estado anterior; inténtelo de nuevo.`,
      )
    } else {
      setNotice(`${pluralActions(targets.length)} → ${STATUS_LABELS[status]}`)
    }
  }, [matches])

  function commitSnooze(ids: string[], daysFromNow: number) {
    const until = snoozeUntil(daysFromNow)
    const next = { ...snooze, ...Object.fromEntries(ids.map((id) => [id, until])) }
    setSnooze(next)
    setSnoozeTargets(null)
    setSelected(new Set())
    if (!writeSnooze(next)) {
      setActionError('Su navegador no permite guardar los aplazamientos; se perderán al recargar la página.')
    } else {
      setNotice(`${pluralActions(ids.length)} aplazadas hasta el ${formatDate(until)}`)
    }
  }

  function unsnooze(ids: string[]) {
    const next = { ...snooze }
    ids.forEach((id) => delete next[id])
    setSnooze(next)
    writeSnooze(next)
  }

  function targetIds(): string[] {
    if (selected.size > 0) return [...selected]
    return active ? [active.id] : []
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function setMove(delta: number) {
    if (visible.length === 0) return
    const idx = Math.max(0, Math.min(visible.length - 1, (activeIndex < 0 ? 0 : activeIndex) + delta))
    setActiveId(visible[idx].id)
  }

  // ── Keyboard (accelerant only: everything below also has a visible button) ─
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      if (document.body.dataset.palette === 'open') return
      const key = e.key.toLowerCase()
      // Enter on a focused button/link must keep its native behaviour
      if (e.key === 'Enter' && e.target instanceof HTMLElement && ['BUTTON', 'A'].includes(e.target.tagName)) return

      if (snoozeTargets) {
        if (e.key === 'Escape') setSnoozeTargets(null)
        else if (key === '1') commitSnooze(snoozeTargets, 1)
        else if (key === '2') commitSnooze(snoozeTargets, 3)
        else if (key === '3') commitSnooze(snoozeTargets, 7)
        return
      }
      if (helpOpen) {
        if (e.key === 'Escape' || e.key === '?') setHelpOpen(false)
        return
      }
      if (key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); setMove(1) }
      else if (key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); setMove(-1) }
      else if (e.key === 'Enter' || key === 'o') { if (active) { setDetailOpen(true) } }
      else if (key === 'x') { if (active) toggleSelect(active.id) }
      else if (key === '/') { e.preventDefault(); searchRef.current?.focus() }
      else if (e.key === '?') setHelpOpen(true)
      else if (key === 'h') { const ids = targetIds(); if (ids.length) setSnoozeTargets(ids) }
      else if (key in STATUS_KEYS) { const ids = targetIds(); if (ids.length) applyStatus(ids, STATUS_KEYS[key]) }
      else if (e.key === 'Escape') {
        if (selected.size > 0) setSelected(new Set())
        else setDetailOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 3500)
    return () => clearTimeout(t)
  }, [notice])

  // ── Views ──────────────────────────────────────────────────────────────────
  const activeView = allViews.find((v) => filtersEqual(v.filters, filters))

  function saveView() {
    const name = newViewName.trim()
    if (!name) return
    const view: SavedView = { id: `custom-${Date.now()}`, name, filters }
    const next = [...customViews, view]
    setCustomViews(next)
    setSavingView(false)
    setNewViewName('')
    if (!writeViews(next)) setActionError('Su navegador no permite guardar vistas; se perderá al recargar la página.')
  }

  function deleteView(id: string) {
    const next = customViews.filter((v) => v.id !== id)
    setCustomViews(next)
    writeViews(next)
  }

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  function changeMode(next: ViewMode) {
    setMode(next)
    try { window.localStorage.setItem('opeflux.triage.mode', next) } catch { /* preference only */ }
  }

  const allVisibleSelected = visible.length > 0 && visible.every((m) => selected.has(m.id))

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div role="status" className="border border-dashed border-border-heavy py-32 text-center font-mono text-sm uppercase tracking-widest animate-pulse">
        Cargando acciones…
      </div>
    )
  }

  if (loadError) {
    return (
      <div role="alert" className="border-2 border-accent-danger bg-accent-danger-bg p-12 text-center">
        <p className="mb-4 font-mono text-xs font-bold uppercase tracking-widest text-accent-danger">
          No se han podido cargar las acciones. Esto no significa que no tenga ninguna.
        </p>
        <button
          type="button"
          onClick={() => { setLoading(true); load() }}
          className="border border-accent-danger px-4 py-2 font-mono text-[11px] font-bold uppercase text-accent-danger cursor-pointer hover:bg-accent-danger hover:text-bg-elevated"
        >
          Reintentar
        </button>
      </div>
    )
  }

  const noIdentity = filters.mine && !me.fullName && !me.email

  return (
    <div>
      {/* Summary */}
      <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-text-secondary" aria-live="polite">
        <strong className="text-text-primary">{pluralActions(matches.length)}</strong>
        {' · '}{counts.pendientes} {counts.pendientes === 1 ? 'pendiente' : 'pendientes'}
        {' · '}{counts.enCurso} en curso
        {counts.vencidas > 0 && <strong className="text-accent-danger"> · {counts.vencidas} {counts.vencidas === 1 ? 'vencida' : 'vencidas'}</strong>}
        {counts.aplazadas > 0 && <> · {counts.aplazadas} {counts.aplazadas === 1 ? 'aplazada' : 'aplazadas'}</>}
      </p>

      {/* Saved views */}
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Vistas guardadas">
        {allViews.map((v) => {
          const on = activeView?.id === v.id
          const badge =
            v.id === 'mis-acciones' ? counts.mias :
            v.id === 'vencidas' ? counts.vencidas :
            v.id === 'aplazadas' ? counts.aplazadas : null
          return (
            <span key={v.id} className="inline-flex">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setFilters(v.filters)}
                className={`border px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  on ? 'border-text-primary bg-text-primary text-bg-elevated' : 'border-border-light bg-bg-elevated text-text-secondary hover:border-text-primary hover:text-text-primary'
                }`}
              >
                {v.name}{badge !== null ? ` · ${badge}` : ''}
              </button>
              {!v.builtIn && (
                <button
                  type="button"
                  onClick={() => deleteView(v.id)}
                  aria-label={`Eliminar la vista ${v.name}`}
                  className="border border-l-0 border-border-light bg-bg-elevated px-1.5 font-mono text-[11px] text-text-muted cursor-pointer hover:text-accent-danger"
                >
                  ×
                </button>
              )}
            </span>
          )
        })}
        {!activeView && !savingView && (
          <button
            type="button"
            onClick={() => setSavingView(true)}
            className="border border-dashed border-text-primary px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer hover:bg-text-primary hover:text-bg-elevated"
          >
            + Guardar esta vista
          </button>
        )}
        {savingView && (
          <form onSubmit={(e) => { e.preventDefault(); saveView() }} className="flex items-center gap-1">
            <label className="sr-only" htmlFor="new-view-name">Nombre de la vista</label>
            <input
              id="new-view-name"
              autoFocus
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder="Nombre de la vista"
              className="border border-border-heavy bg-bg-elevated px-2 py-1 font-mono text-xs outline-none"
            />
            <button type="submit" className="border border-text-primary bg-text-primary px-2 py-1 font-mono text-[11px] font-bold uppercase text-bg-elevated cursor-pointer">Guardar</button>
            <button type="button" onClick={() => { setSavingView(false); setNewViewName('') }} className="px-2 py-1 font-mono text-[11px] uppercase text-text-secondary cursor-pointer hover:text-text-primary">Cancelar</button>
          </form>
        )}
      </div>

      {/* Filters + mode toggle */}
      <div className="mb-3 flex flex-col gap-3 border border-border-heavy bg-bg-elevated p-3 xl:flex-row xl:items-center">
        <div className="xl:w-1/3">
          <label htmlFor="triage-search" className="sr-only">Buscar acciones</label>
          <input
            id="triage-search"
            ref={searchRef}
            type="search"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Buscar cliente, CIF, disposición o responsable  ( / )"
            className="w-full border-b-2 border-border-heavy bg-transparent py-1.5 font-mono text-sm outline-none placeholder:text-text-muted"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 xl:flex-1">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por estado">
            {(['all', ...ALL_STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={filters.status === s}
                onClick={() => setFilters({ ...filters, status: s })}
                className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${filters.status === s ? 'border-text-primary bg-text-primary text-bg-elevated' : 'border-border-light text-text-secondary hover:border-text-primary'}`}
              >
                {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por prioridad">
            {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={filters.priority === p}
                onClick={() => setFilters({ ...filters, priority: p })}
                className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${filters.priority === p ? 'border-text-primary bg-text-primary text-bg-elevated' : 'border-border-light text-text-secondary hover:border-text-primary'}`}
              >
                {p === 'all' ? 'Todas' : PRIORITY_LABELS[p]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 xl:ml-auto">
          <div className="flex" role="group" aria-label="Modo de visualización">
            {(['lista', 'tabla'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => changeMode(m)}
                className={`border border-border-heavy px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${mode === m ? 'bg-text-primary text-bg-elevated' : 'bg-bg-elevated hover:bg-bg-secondary'}`}
              >
                {m === 'lista' ? 'Lista' : 'Tabla'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="border border-border-light px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-text-secondary cursor-pointer hover:border-text-primary hover:text-text-primary"
          >
            Atajos ?
          </button>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="mb-3 flex items-start justify-between gap-4 border-2 border-accent-danger bg-accent-danger-bg p-3 font-sans text-sm text-accent-danger">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="font-mono text-[11px] font-bold uppercase cursor-pointer underline">Cerrar</button>
        </div>
      )}

      {/* Bulk bar */}
      {selected.size > 0 && (
        <div role="toolbar" aria-label="Acciones en bloque" className="sticky top-[60px] z-30 mb-3 flex flex-wrap items-center gap-2 border-2 border-border-heavy bg-text-primary p-2 text-bg-elevated">
          <span className="px-2 font-mono text-[11px] font-bold uppercase tracking-wider">
            {selected.size} {selected.size === 1 ? 'seleccionada' : 'seleccionadas'}
          </span>
          {ALL_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { applyStatus([...selected], s); setSelected(new Set()) }}
              className="border border-bg-elevated/60 px-2 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer hover:bg-bg-elevated hover:text-text-primary"
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
          <button type="button" onClick={() => setSnoozeTargets([...selected])} className="border border-bg-elevated/60 px-2 py-0.5 font-mono text-[11px] font-bold uppercase cursor-pointer hover:bg-bg-elevated hover:text-text-primary">
            Aplazar
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto px-2 font-mono text-[11px] uppercase underline cursor-pointer">
            Quitar selección
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Queue */}
        <div className="min-w-0">
          {visible.length === 0 ? (
            <div className="border border-border-heavy bg-bg-elevated p-12 text-center">
              <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-text-secondary">
                {noIdentity
                  ? 'No podemos identificar su usuario para filtrar «Mis acciones».'
                  : matches.length === 0
                    ? 'Todavía no hay acciones registradas.'
                    : filters.mine
                      ? 'No tiene acciones asignadas en esta vista.'
                      : 'Ninguna acción coincide con estos filtros.'}
              </p>
              {filters.mine && !noIdentity && (
                <p className="mb-3 font-sans text-sm text-text-secondary">
                  Se buscan las acciones cuyo responsable coincide con «{me.fullName ?? me.email}».
                </p>
              )}
              {matches.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="border border-text-primary px-4 py-2 font-mono text-[11px] font-bold uppercase cursor-pointer hover:bg-text-primary hover:text-bg-elevated"
                >
                  Ver todas
                </button>
              )}
            </div>
          ) : mode === 'lista' ? (
            <ul className="border-2 border-border-heavy bg-bg-elevated divide-y divide-border-light" aria-label="Cola de acciones">
              <li className="flex items-center gap-3 bg-bg-primary px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                <input
                  type="checkbox"
                  aria-label="Seleccionar todas las acciones visibles"
                  checked={allVisibleSelected}
                  onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((m) => m.id)))}
                  className="h-4 w-4 cursor-pointer accent-black"
                />
                <span>{pluralActions(visible.length)}</span>
                <label className="ml-auto flex items-center gap-1">
                  Ordenar
                  <select
                    value={`${sort.key}:${sort.dir}`}
                    onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort({ key: key as SortKey, dir: dir as 'asc' | 'desc' }) }}
                    className="border border-border-light bg-bg-elevated px-1 py-0.5 font-mono text-[10px] uppercase"
                  >
                    <option value="urgencia:asc">Urgencia</option>
                    <option value="plazo:asc">Plazo (primero el más próximo)</option>
                    <option value="prioridad:asc">Prioridad</option>
                    <option value="cliente:asc">Cliente (A–Z)</option>
                  </select>
                </label>
              </li>
              {visible.map((m) => {
                const isActive = m.id === activeId
                const overdue = isOverdue(m)
                const rel = deadlineLabel(m.deadline)
                return (
                  <li
                    key={m.id}
                    id={`row-${m.id}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`flex items-center gap-3 px-3 py-2 ${isActive ? 'bg-bg-secondary shadow-[inset_4px_0_0_0_#0A0A0A]' : 'hover:bg-bg-primary'}`}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar ${m.clientName}`}
                      checked={selected.has(m.id)}
                      onChange={() => toggleSelect(m.id)}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-black"
                    />
                    <button
                      type="button"
                      onClick={() => { setActiveId(m.id); setDetailOpen(true) }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <PriorityBadge priority={m.priority} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-sans text-sm font-bold">{m.clientName}</span>
                        <span className="block truncate font-sans text-xs text-text-secondary">{m.regulatoryTitle}</span>
                      </span>
                      <span className={`hidden shrink-0 text-right font-mono text-[11px] sm:block ${overdue ? 'font-bold text-accent-danger' : 'text-text-secondary'}`}>
                        {m.deadline ? formatDate(m.deadline) : 'Sin plazo'}
                        {rel && isOpen(m) && <span className="block text-[10px]">{rel}</span>}
                      </span>
                      <span className="hidden shrink-0 md:block"><StatusChip status={m.status} /></span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="overflow-x-auto border-2 border-border-heavy bg-bg-elevated">
              <table className="w-full border-collapse text-left font-sans text-sm">
                <caption className="sr-only">Acciones, ordenables por columna</caption>
                <thead className="bg-bg-primary font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                  <tr>
                    <th scope="col" className="w-8 px-3 py-2">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todas las acciones visibles"
                        checked={allVisibleSelected}
                        onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((m) => m.id)))}
                        className="h-4 w-4 cursor-pointer accent-black"
                      />
                    </th>
                    {([
                      ['cliente', 'Cliente'],
                      ['disposicion', 'Disposición'],
                      ['prioridad', 'Prioridad'],
                      ['plazo', 'Plazo'],
                      ['responsable', 'Responsable'],
                      ['estado', 'Estado'],
                    ] as [SortKey, string][]).map(([key, label]) => (
                      <th
                        key={key}
                        scope="col"
                        aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-3 py-2"
                      >
                        <button type="button" onClick={() => toggleSort(key)} className="flex items-center gap-1 font-bold uppercase tracking-widest cursor-pointer hover:text-text-primary">
                          {label}
                          <span aria-hidden="true">{sort.key === key ? (sort.dir === 'asc' ? '↑' : '↓') : ''}</span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light">
                  {visible.map((m) => {
                    const isActive = m.id === activeId
                    const overdue = isOverdue(m)
                    return (
                      <tr
                        key={m.id}
                        id={`row-${m.id}`}
                        aria-current={isActive ? 'true' : undefined}
                        onClick={() => { setActiveId(m.id); setDetailOpen(true) }}
                        className={`cursor-pointer ${isActive ? 'bg-bg-secondary shadow-[inset_4px_0_0_0_#0A0A0A]' : 'hover:bg-bg-primary'}`}
                      >
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar ${m.clientName}`}
                            checked={selected.has(m.id)}
                            onChange={() => toggleSelect(m.id)}
                            className="h-4 w-4 cursor-pointer accent-black"
                          />
                        </td>
                        <td className="px-3 py-2 font-bold">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setActiveId(m.id); setDetailOpen(true) }} className="text-left cursor-pointer">
                            {m.clientName}
                          </button>
                        </td>
                        <td className="max-w-[260px] truncate px-3 py-2 text-text-secondary" title={m.regulatoryTitle}>{m.regulatoryTitle}</td>
                        <td className="px-3 py-2"><PriorityBadge priority={m.priority} /></td>
                        <td className={`whitespace-nowrap px-3 py-2 font-mono text-xs ${overdue ? 'font-bold text-accent-danger' : ''}`}>{formatDate(m.deadline)}</td>
                        <td className="px-3 py-2">{m.assignedTo || 'Sin asignar'}</td>
                        <td className="px-3 py-2"><StatusChip status={m.status} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detail */}
        <aside
          aria-label="Detalle de la acción"
          className={`${detailOpen ? 'fixed inset-0 z-40 overflow-y-auto bg-bg-primary p-3' : 'hidden'} lg:static lg:block lg:overflow-visible lg:bg-transparent lg:p-0`}
        >
          <div className="lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-90px)] lg:overflow-y-auto">
            {active ? (
              <MatchDetail
                match={active}
                snoozedUntil={snooze[active.id] ?? null}
                onStatus={(s) => applyStatus([active.id], s)}
                onSnooze={() => setSnoozeTargets([active.id])}
                onUnsnooze={() => unsnooze([active.id])}
                onClose={() => setDetailOpen(false)}
              />
            ) : (
              <div className="border-2 border-dashed border-border-light p-8 text-center font-mono text-xs uppercase tracking-widest text-text-muted">
                Seleccione una acción para ver el detalle
              </div>
            )}
          </div>
        </aside>
      </div>

      {notice && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 border-2 border-border-heavy bg-text-primary px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-bg-elevated">
          {notice}
        </div>
      )}

      {/* Snooze dialog */}
      {snoozeTargets && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-bg-dark/40 p-4 sm:items-center" onClick={() => setSnoozeTargets(null)}>
          <div role="dialog" aria-modal="true" aria-label="Aplazar" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm border-[3px] border-border-heavy bg-bg-elevated p-5 shadow-[8px_8px_0_0_#0A0A0A]">
            <h2 className="font-serif text-2xl font-bold">Aplazar {pluralActions(snoozeTargets.length)}</h2>
            <p className="mb-4 mt-1 font-sans text-sm text-text-secondary">
              Se ocultan de la cola hasta esa fecha (vista «Aplazadas»). El aplazamiento se guarda solo en este navegador; no lo ven sus compañeros.
            </p>
            <div className="flex flex-col gap-2">
              {([[1, 'Mañana', 1], [3, 'En 3 días', 2], [7, 'Dentro de una semana', 3]] as const).map(([days, label, hint]) => (
                <button
                  key={days}
                  type="button"
                  autoFocus={days === 1}
                  onClick={() => commitSnooze(snoozeTargets, days)}
                  className="flex items-center justify-between border-2 border-border-heavy px-3 py-2 font-mono text-xs font-bold uppercase cursor-pointer hover:bg-text-primary hover:text-bg-elevated"
                >
                  {label}
                  <kbd className="border border-border-light px-1 text-[10px] text-text-muted">{hint}</kbd>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setSnoozeTargets(null)} className="mt-3 font-mono text-[11px] uppercase text-text-secondary underline cursor-pointer">Cancelar</button>
          </div>
        </div>
      )}

      {/* Shortcuts help */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg-dark/40 p-4" onClick={() => setHelpOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Atajos de teclado" onClick={(e) => e.stopPropagation()} className="w-full max-w-md border-[3px] border-border-heavy bg-bg-elevated p-5 shadow-[8px_8px_0_0_#0A0A0A]">
            <h2 className="font-serif text-2xl font-bold">Atajos de teclado</h2>
            <p className="mb-3 mt-1 font-sans text-sm text-text-secondary">Son un acelerador: todo se puede hacer también con el ratón.</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-sans text-sm">
              {[
                ['J / ↓', 'Siguiente acción'],
                ['K / ↑', 'Acción anterior'],
                ['Intro', 'Abrir detalle'],
                ['X', 'Marcar / desmarcar para acciones en bloque'],
                ['P', 'Pendiente'],
                ['E', 'En curso'],
                ['C', 'Completada'],
                ['D', 'Descartada'],
                ['H', 'Aplazar'],
                ['/', 'Buscar'],
                ['⌘K / Ctrl K', 'Paleta de comandos'],
                ['Esc', 'Cerrar / quitar selección'],
              ].map(([k, d]) => (
                <div key={k} className="contents">
                  <dt><kbd className="border border-border-heavy px-1.5 font-mono text-xs">{k}</kbd></dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => setHelpOpen(false)} className="mt-4 border-2 border-border-heavy px-3 py-1 font-mono text-xs font-bold uppercase cursor-pointer hover:bg-text-primary hover:text-bg-elevated">Cerrar</button>
          </div>
        </div>
      )}
    </div>
  )
}
