'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ClientProfile } from '@/lib/queries'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
import { isTypingTarget, pluralActions, shortDate } from '@/lib/midnight'
import { EmptyPanel, ErrorPanel, Kbd, PageHeader, SkeletonRows } from '@/components/midnight/ui'
import { usePageActions, useMidnight } from '@/components/midnight/context'

const PAGE_SIZE = 80
const ENTITY_LABELS: Record<string, string> = {
  SL: 'S.L.', SA: 'S.A.', autonomo: 'Autónomo', asociacion: 'Asociación', fundacion: 'Fundación', cooperativa: 'Cooperativa',
}

interface Workload {
  open: number
  overdue: number
  nextDeadline: string | null
}

export default function MidnightClients() {
  const router = useRouter()
  const { paletteOpen, helpOpen } = useMidnight()
  const [clients, setClients] = useState<ClientProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [workloads, setWorkloads] = useState<Record<string, Workload>>({})
  const [workloadError, setWorkloadError] = useState(false)
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState('all')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editing, setEditing] = useState<ClientProfile | null>(null)
  const [deleting, setDeleting] = useState<ClientProfile | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch('/api/clients')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setClients(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(`No se ha podido cargar la cartera (${e instanceof Error ? e.message : 'error'}).`)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    fetch('/api/matches/stats')
      .then((r) => {
        if (!r.ok) throw new Error()
        return r.json()
      })
      .then((d) => setWorkloads(d?.byClient ?? {}))
      .catch(() => setWorkloadError(true))
  }, [])

  useEffect(() => setVisible(PAGE_SIZE), [search, entity, overdueOnly])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (paletteOpen || helpOpen || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '/') {
        e.preventDefault()
        document.getElementById('cl-search')?.focus()
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setEditing(null)
        setShowForm(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paletteOpen, helpOpen])

  usePageActions([
    { id: 'new', label: 'Añadir cliente', hint: 'N', group: 'Clientes', onSelect: () => { setEditing(null); setShowForm(true) } },
    { id: 'import', label: 'Importar clientes desde CSV', group: 'Clientes', onSelect: () => setShowImport(true) },
    ...clients.slice(0, 60).map((c) => ({
      id: `c-${c.id}`,
      label: `Editar ${c.name} · ${c.cif}`,
      group: 'Clientes',
      onSelect: () => { setEditing(c); setShowForm(true) },
    })),
  ])

  const wl = (c: ClientProfile): Workload | undefined => workloads[c.cif.toUpperCase()]

  const entityCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of clients) m[c.entityType ?? 'otros'] = (m[c.entityType ?? 'otros'] ?? 0) + 1
    return m
  }, [clients])

  const q = search.trim().toLowerCase()
  const filtered = clients.filter(
    (c) =>
      (entity === 'all' || (c.entityType ?? 'otros') === entity) &&
      (!overdueOnly || (wl(c)?.overdue ?? 0) > 0) &&
      (!q ||
        c.name.toLowerCase().includes(q) ||
        c.cif.toLowerCase().includes(q) ||
        (c.provincia ?? '').toLowerCase().includes(q) ||
        (c.convenioColectivo ?? '').toLowerCase().includes(q) ||
        c.cnaeCodes.some((x) => x.includes(q))),
  )
  const withOpen = clients.filter((c) => (wl(c)?.open ?? 0) > 0).length

  async function confirmDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      const res = await fetch(`/api/clients?id=${deleting.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setDeleting(null)
      void load()
    } catch (e) {
      setDeleteError(`No se ha podido eliminar el cliente (${e instanceof Error ? e.message : 'error'}).`)
    } finally {
      setDeleteBusy(false)
    }
  }

  const grid = 'grid items-center gap-3 px-4 md:grid-cols-[minmax(0,2.2fr)_72px_minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,1fr)_56px_92px_64px]'

  return (
    <>
      <PageHeader title="Clientes" meta={loading ? 'cargando…' : `${filtered.length} de ${clients.length} · ${withOpen} con acciones abiertas`}>
        <button className="m-btn" onClick={() => setShowImport(true)}>Importar CSV</button>
        <button className="m-btn m-btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}>
          Añadir cliente <Kbd>N</Kbd>
        </button>
      </PageHeader>

      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[var(--m-border)] px-3 py-1.5">
        <button className="m-btn m-btn-ghost" data-active={entity === 'all'} onClick={() => setEntity('all')}>
          Todos <span className="m-mono text-[11px] text-[var(--m-text-3)]">{clients.length}</span>
        </button>
        {Object.entries(entityCounts).map(([t, n]) => (
          <button key={t} className="m-btn m-btn-ghost" data-active={entity === t} onClick={() => setEntity(t)}>
            {ENTITY_LABELS[t] ?? t} <span className="m-mono text-[11px] text-[var(--m-text-3)]">{n}</span>
          </button>
        ))}
        <button className="m-btn ml-2" aria-pressed={overdueOnly} disabled={workloadError} onClick={() => setOverdueOnly((v) => !v)}>
          Con acciones vencidas
        </button>
        <div className="relative ml-auto w-full sm:w-[260px]">
          <input
            id="cl-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, CIF, provincia, CNAE, convenio…"
            aria-label="Buscar clientes"
            className="m-input pr-8"
          />
          <span className="pointer-events-none absolute right-2 top-1.5"><Kbd>/</Kbd></span>
        </div>
      </div>

      {workloadError && (
        <div role="alert" className="shrink-0 border-b border-[var(--m-border)] px-4 py-1.5 text-[12px] font-medium text-[var(--m-error)]">
          No se ha podido cargar la carga de trabajo por cliente; las columnas «Acciones» y «Plazo» no son fiables ahora mismo.
        </div>
      )}

      <div className={`${grid} m-label hidden h-7 shrink-0 border-b border-[var(--m-border)] md:grid`}>
        <span>Cliente</span><span>Entidad</span><span>CNAE</span><span>Convenio</span><span>Comunidad</span>
        <span className="text-right">Empl.</span><span className="text-right">Acciones</span><span className="text-right">Plazo</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <SkeletonRows rows={10} />
        ) : error ? (
          <ErrorPanel title="Error al cargar la cartera" detail={error} onRetry={() => { setLoading(true); void load() }} />
        ) : clients.length === 0 ? (
          <EmptyPanel title="La cartera está vacía" detail="Sin clientes no hay cruce con la normativa. Añade el primero o importa tu cartera desde un CSV.">
            <button className="m-btn m-btn-primary" onClick={() => setShowForm(true)}>Añadir cliente</button>
            <button className="m-btn" onClick={() => setShowImport(true)}>Importar CSV</button>
          </EmptyPanel>
        ) : filtered.length === 0 ? (
          <EmptyPanel title="Ningún cliente coincide con los filtros">
            <button className="m-btn" onClick={() => { setSearch(''); setEntity('all'); setOverdueOnly(false) }}>Quitar filtros</button>
          </EmptyPanel>
        ) : (
          <>
            {filtered.slice(0, visible).map((c) => {
              const w = wl(c)
              return (
                <div key={c.id} className={`${grid} m-row m-row-hover min-h-9 py-1.5`}>
                  <button className="min-w-0 text-left" onClick={() => { setEditing(c); setShowForm(true) }} title="Editar cliente">
                    <span className="block truncate text-[13px]">{c.name}</span>
                    <span className="m-mono block text-[11px] text-[var(--m-text-3)]">{c.cif}{c.provincia ? ` · ${c.provincia}` : ''}</span>
                  </button>
                  <span className="hidden text-[12px] text-[var(--m-text-2)] md:block">{c.entityType ? ENTITY_LABELS[c.entityType] ?? c.entityType : '—'}</span>
                  <span className="m-mono hidden truncate text-[11.5px] text-[var(--m-text-2)] md:block">{c.cnaeCodes.length ? c.cnaeCodes.join(' ') : '—'}</span>
                  <span className="hidden truncate text-[12px] text-[var(--m-text-2)] md:block" title={c.convenioColectivo ?? ''}>{c.convenioColectivo || '—'}</span>
                  <span className="hidden truncate text-[12px] text-[var(--m-text-2)] md:block">{c.comunidad || '—'}</span>
                  <span className="m-mono hidden text-right text-[11.5px] text-[var(--m-text-2)] md:block">{c.numEmployees}</span>
                  <span className="m-mono text-[11.5px] md:text-right">
                    {workloadError ? (
                      <span className="text-[var(--m-text-3)]">—</span>
                    ) : w && w.open > 0 ? (
                      <Link href={`/d/matches?q=${encodeURIComponent(c.cif)}&open=1`} className={w.overdue > 0 ? 'text-[var(--m-danger)] hover:underline' : 'text-[var(--m-accent)] hover:underline'}>
                        {pluralActions(w.open)}{w.overdue > 0 ? ` · ${w.overdue} venc.` : ''}
                      </Link>
                    ) : (
                      <span className="text-[var(--m-text-3)]">0 acciones</span>
                    )}
                  </span>
                  <span className="m-mono hidden text-right text-[11.5px] text-[var(--m-text-3)] md:block">{workloadError ? '—' : shortDate(w?.nextDeadline ?? null)}</span>
                </div>
              )
            })}
            {filtered.length > visible && (
              <div className="flex justify-center p-3">
                <button className="m-btn" onClick={() => setVisible((v) => v + PAGE_SIZE)}>Cargar más ({filtered.length - visible} restantes)</button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="m-legacy">
        {showForm && (
          <ClientFormModal
            client={editing}
            onClose={() => { setShowForm(false); setEditing(null) }}
            onSaved={() => { setShowForm(false); setEditing(null); void load() }}
            onDelete={editing ? () => { setShowForm(false); setDeleting(editing); setEditing(null) } : undefined}
          />
        )}
        {showImport && <ClientImportModal onClose={() => setShowImport(false)} onImported={() => { setShowImport(false); void load() }} />}
      </div>

      {deleting && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1b1915]/40 p-4" role="alertdialog" aria-label="Eliminar cliente">
          <div className="w-full max-w-sm rounded-lg border border-[var(--m-border-strong)] bg-[var(--m-panel)] p-4">
            <h2 className="m-serif text-[17px] font-medium">¿Eliminar a {deleting.name}?</h2>
            <p className="mt-1 text-[12.5px] text-[var(--m-text-2)]">Se borrarán también sus acciones. No se puede deshacer.</p>
            {deleteError && <p role="alert" className="mt-2 text-[12.5px] font-medium text-[var(--m-error)]">{deleteError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="m-btn" onClick={() => { setDeleting(null); setDeleteError(null) }} disabled={deleteBusy}>Cancelar</button>
              <button className="m-btn m-btn-primary" onClick={() => void confirmDelete()} disabled={deleteBusy}>{deleteBusy ? 'Eliminando…' : 'Eliminar cliente'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
