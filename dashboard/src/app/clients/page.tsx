'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
import ClientSheet from '@/components/ClientSheet'
import WorkloadChip from '@/components/WorkloadChip'
import type { ClientProfile } from '@/lib/queries'
import type { ClientMatch } from '@/lib/mock-data'
import { workloadFor, compareWorkloads, type ClientWorkload } from '@/lib/portal'

// ─── Entity type label ────────────────────────────────────────────────────────

const ENTITY_LABELS: Record<string, string> = {
  SL:         'S.L.',
  SA:         'S.A.',
  autonomo:   'Autónomo',
  asociacion: 'Asociación',
  fundacion:  'Fundación',
  cooperativa:'Cooperativa',
}

function entityLabel(type: string | null): string {
  if (!type) return '—'
  return ENTITY_LABELS[type] ?? type
}

// ─── Tax regime label ─────────────────────────────────────────────────────────

const REGIME_LABELS: Record<string, string> = {
  general:      'General',
  simplificado: 'Simplif.',
  modulos:      'Módulos',
}

function regimeLabel(regime: string | null): string {
  if (!regime) return '—'
  return REGIME_LABELS[regime] ?? regime
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function ClientAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <div
      className="flex h-12 w-12 flex-shrink-0 items-center justify-center font-serif text-xl border-4 border-text-primary bg-text-primary text-bg-primary select-none mt-1"
      aria-hidden="true"
    >
      {initials}
    </div>
  )
}

// ─── Delete confirmation ──────────────────────────────────────────────────────

function DeleteConfirm({
  clientName,
  onConfirm,
  onCancel,
  deleting,
  error,
}: {
  error: boolean
  clientName: string
  onConfirm: () => void
  onCancel: () => void
  deleting: boolean
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-dark/80 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm border-[3px] border-border-heavy bg-bg-elevated p-6 shadow-[12px_12px_0_0_rgba(10,10,10,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 inline-block font-mono text-xs font-bold text-accent-danger border border-accent-danger px-2 py-1 bg-accent-danger-bg">
          !! PELIGRO
        </div>
        <h3 className="font-serif text-2xl font-bold uppercase text-text-primary">Eliminar Registro</h3>
        <p className="mt-2 text-sm font-sans text-text-secondary leading-relaxed border-l-[3px] border-text-primary pl-3 bg-bg-primary p-2">
          ¿Confirma eliminación absoluta de entidad <strong className="text-text-primary font-bold">{clientName}</strong>? No se admiten reversiones.
        </p>
        {error && (
          <p role="alert" className="mt-3 font-mono text-xs font-bold text-accent-danger">
            No se ha podido eliminar el registro. Inténtelo de nuevo.
          </p>
        )}
        <div className="mt-6 flex items-center justify-end gap-4">
          <button
            onClick={onCancel}
            className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
          >
            Abortar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="font-mono text-xs font-bold uppercase tracking-widest bg-accent-danger text-bg-elevated px-4 py-2 border border-accent-danger hover:bg-bg-elevated hover:text-accent-danger transition-colors cursor-pointer disabled:opacity-50"
          >
            {deleting ? 'Borrado en curso...' : 'Ejecutar Borrado'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Client card ──────────────────────────────────────────────────────────────

function ClientCard({
  client,
  workload,
  onOpen,
  onEdit,
}: {
  client: ClientProfile
  /** null while loading or when the actions could not be loaded */
  workload: ClientWorkload | null
  onOpen: () => void
  onEdit: () => void
}) {
  return (
    <div className="group border-[2px] border-border-heavy bg-bg-elevated relative transition-transform hover:-translate-y-1 hover:shadow-[6px_6px_0_0_rgba(10,10,10,1)] flex flex-col justify-between">
      {/* Header */}
      <div className="p-5">
        <div className="mb-4 flex items-start gap-4">
          <ClientAvatar name={client.name} />
          <div className="min-w-0 flex-1">
            <h3 className="font-serif text-2xl font-bold leading-tight uppercase line-clamp-2" title={client.name}>
              {client.name}
            </h3>
            <p className="font-mono text-sm border-b border-border-light inline-block pb-px mt-1">{client.cif}</p>
          </div>
        </div>

        <div className="mb-4">
          {workload ? (
            <WorkloadChip workload={workload} />
          ) : (
            <span className="inline-block border border-dashed border-border-light px-2 py-1 font-mono text-[11px] text-text-muted">
              Acciones no disponibles
            </span>
          )}
        </div>

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-px bg-border-light border border-border-light">
          {client.provincia && (
            <div className="bg-bg-primary p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-1">Zona</p>
              <p className="font-sans text-xs font-bold truncate" title={client.provincia}>{client.provincia}</p>
            </div>
          )}
          {client.taxRegime && (
            <div className="bg-bg-primary p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-1">Fiscalidad</p>
              <p className="font-sans text-xs font-bold truncate">{regimeLabel(client.taxRegime)}</p>
            </div>
          )}
          {client.convenioColectivo && (
            <div className="col-span-2 bg-bg-primary p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-1">Convenio</p>
              <p className="font-sans text-xs font-bold truncate">{client.convenioColectivo}</p>
            </div>
          )}
        </div>

        {/* CNAE codes */}
        <div className="mt-4 pt-4 border-t border-dashed border-border-light">
          <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-2">Clasificación CNAE</p>
          {client.cnaeCodes.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {client.cnaeCodes.slice(0, 4).map((code) => (
                <span key={code} className="font-mono text-[10px] bg-bg-primary border border-border-light px-1.5 py-0.5 font-bold">
                  {code}
                </span>
              ))}
              {client.cnaeCodes.length > 4 && (
                <span className="font-mono text-[10px] text-text-secondary py-0.5 ml-1">
                  +{client.cnaeCodes.length - 4}
                </span>
              )}
            </div>
          ) : (
             <span className="font-mono text-[10px] italic text-text-secondary">Sin CNAE</span>
          )}
        </div>
      </div>
      
      {/* Actions footer */}
      <div className="grid grid-cols-2 border-t-2 border-border-heavy mt-2 font-mono text-[10px] uppercase font-bold tracking-widest bg-bg-primary">
        <button
          onClick={onOpen}
          className="py-2 border-r border-border-heavy bg-text-primary text-bg-elevated hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
        >
          Ver ficha
        </button>
        <button
          onClick={onEdit}
          className="py-2 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
        >
          Modificar
        </button>
      </div>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center border-2 border-dashed border-border-heavy bg-bg-primary py-24 px-4 text-center">
      <h3 className="font-serif text-4xl font-bold uppercase text-text-primary mb-4">Aún no tiene clientes</h3>
      <p className="max-w-md font-sans text-sm text-text-secondary leading-relaxed mb-8">
        Suba un archivo CSV con su cartera (CIF, nombre, CNAE, provincia…) y le avisaremos de qué cambios
        del BOE afectan a cada cliente. También puede añadirlos uno a uno.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={onImport}
          className="font-mono text-sm uppercase font-bold bg-text-primary text-bg-elevated px-8 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
        >
          Importar clientes desde CSV
        </button>
        <button
          onClick={onAdd}
          className="font-mono text-sm uppercase font-bold bg-bg-elevated text-text-primary px-8 py-3 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
        >
          [+] Añadir uno a uno
        </button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('all')
  const [workFilter, setWorkFilter] = useState<'all' | 'open' | 'overdue'>('all')
  const [sortBy, setSortBy] = useState<'urgency' | 'name'>('urgency')
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [matchesFailed, setMatchesFailed] = useState(false)
  const [matchesLoaded, setMatchesLoaded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Modal state
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editingClient, setEditingClient] = useState<ClientProfile | null>(null)
  const [deletingClient, setDeletingClient] = useState<ClientProfile | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadClients = useCallback(async () => {
    setError(false)
    try {
      const res = await fetch('/api/clients')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setClients(Array.isArray(data) ? data : [])
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [router])

  const loadMatches = useCallback(async () => {
    setMatchesFailed(false)
    try {
      const res = await fetch('/api/matches')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setMatches(Array.isArray(data) ? data : [])
    } catch {
      setMatchesFailed(true)
    } finally {
      setMatchesLoaded(true)
    }
  }, [router])

  useEffect(() => {
    loadClients()
    loadMatches()
  }, [loadClients, loadMatches])

  // Deep link from the briefing / queue: /clients?cif=B12345678 opens that client's sheet
  const deepLinkApplied = useRef(false)
  useEffect(() => {
    if (deepLinkApplied.current || loading || clients.length === 0) return
    deepLinkApplied.current = true
    const cif = new URLSearchParams(window.location.search).get('cif')
    const target = cif ? clients.find((c) => c.cif.toUpperCase() === cif.toUpperCase()) : null
    if (target) setSelectedId(target.id)
  }, [loading, clients])

  const workloadOf = (c: ClientProfile): ClientWorkload | null =>
    matchesLoaded && !matchesFailed ? workloadFor(c.cif, c.name, matches) : null

  // Filtering
  const filtered = clients.filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.cif.toLowerCase().includes(search.toLowerCase()) ||
      c.provincia?.toLowerCase().includes(search.toLowerCase()) ||
      c.cnaeCodes.some((code) => code.includes(search))

    const matchesEntity = entityFilter === 'all' || (c.entityType ?? 'otros') === entityFilter

    const w = workloadOf(c)
    const matchesWork =
      workFilter === 'all' || (w !== null && (workFilter === 'open' ? w.open.length > 0 : w.overdue > 0))

    return matchesSearch && matchesEntity && matchesWork
  })
  if (sortBy === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  } else if (matchesLoaded && !matchesFailed) {
    filtered.sort((a, b) => compareWorkloads(workloadFor(a.cif, a.name, matches), workloadFor(b.cif, b.name, matches)))
  }

  const withOpen = clients.filter((c) => (workloadOf(c)?.open.length ?? 0) > 0).length
  const withOverdue = clients.filter((c) => (workloadOf(c)?.overdue ?? 0) > 0).length
  const selected = clients.find((c) => c.id === selectedId) ?? null

  // Entity type counts for filter pills
  const typeCount: Record<string, number> = {}
  for (const c of clients) {
    const t = c.entityType ?? 'otros'
    typeCount[t] = (typeCount[t] ?? 0) + 1
  }
  const totalEmployees = clients.reduce((sum, c) => sum + c.numEmployees, 0)

  // Handlers
  function handleAdd() {
    setEditingClient(null)
    setShowForm(true)
  }

  function handleEdit(client: ClientProfile) {
    setEditingClient(client)
    setShowForm(true)
  }

  function handleSaved() {
    setShowForm(false)
    setEditingClient(null)
    loadClients()
  }

  async function handleDelete() {
    if (!deletingClient) return
    setDeleteLoading(true)
    setDeleteError(false)
    try {
      const res = await fetch(`/api/clients?id=${deletingClient.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setDeletingClient(null)
      loadClients()
    } catch {
      setDeleteError(true)
    } finally {
      setDeleteLoading(false)
    }
  }

  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
             <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Su cartera
              </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Clientes
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
            <div className="text-right">
              <p className="text-text-secondary mb-1">Volumen</p>
              <p className="font-bold text-text-primary">{clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}</p>
            </div>
            <button
              onClick={handleAdd}
              className="bg-text-primary text-bg-elevated px-4 py-2 border border-text-primary hover:bg-bg-primary hover:text-text-primary transition-colors cursor-pointer"
            >
              Añadir cliente
            </button>
          </div>
        </header>

        {/* Search + Filters */}
        {clients.length > 0 && (
          <div className="mb-10 p-4 border border-border-heavy bg-bg-elevated gap-4 flex flex-col lg:flex-row justify-between lg:items-center">
            {/* Search */}
            <div className="font-mono text-sm w-full lg:w-1/3">
              <input
                type="text"
                placeholder="Buscar por nombre, CIF, provincia o CNAE"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors uppercase"
              />
            </div>

            {/* Workload filter + sort */}
            <div className="flex flex-wrap gap-2">
              {([
                ['all', 'Todos'],
                ['open', `Con acciones (${matchesLoaded && !matchesFailed ? withOpen : '—'})`],
                ['overdue', `Con plazo vencido (${matchesLoaded && !matchesFailed ? withOverdue : '—'})`],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setWorkFilter(v)}
                  aria-pressed={workFilter === v}
                  disabled={v !== 'all' && (matchesFailed || !matchesLoaded)}
                  className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors disabled:opacity-40 ${workFilter === v ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                >
                  {label}
                </button>
              ))}
              <button
                onClick={() => setSortBy(sortBy === 'urgency' ? 'name' : 'urgency')}
                className="font-mono text-[10px] uppercase font-bold px-2 py-1 border border-border-heavy hover:bg-text-primary hover:text-bg-elevated"
              >
                Orden: {sortBy === 'urgency' ? 'más urgentes primero' : 'por nombre'}
              </button>
            </div>

            {/* Entity type filter */}
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setEntityFilter('all')} 
                className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${entityFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
              >
                Todos ({clients.length})
              </button>
              {Object.entries(typeCount).map(([type, count]) => (
                <button 
                  key={type} 
                  onClick={() => setEntityFilter(type)} 
                  className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${entityFilter === type ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                >
                  {entityLabel(type)} ({count})
                </button>
              ))}
            </div>
          </div>
        )}

        {clients.length > 0 && matchesFailed && (
          <div role="alert" className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-accent-danger bg-accent-danger-bg p-4">
            <p className="font-mono text-xs font-bold text-accent-danger">
              No se han podido cargar las acciones: los plazos de cada cliente no se muestran.
            </p>
            <button
              onClick={loadMatches}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
            Cargando clientes…
          </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-danger font-bold mb-4">
              No se han podido cargar los clientes.
            </p>
            <button
              onClick={() => { setLoading(true); loadClients() }}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : clients.length === 0 ? (
          <EmptyClients onAdd={handleAdd} onImport={() => setShowImport(true)} />
        ) : filtered.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold mb-2">
              Sin resultados
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              Pruebe con otro CIF, nombre o provincia, o cambie los filtros.
            </p>
            <button
              onClick={() => { setSearch(''); setEntityFilter('all'); setWorkFilter('all') }}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                workload={workloadOf(client)}
                onOpen={() => setSelectedId(client.id)}
                onEdit={() => handleEdit(client)}
              />
            ))}
          </div>
        )}
      </div>

      <Footer />

      {selected && matchesLoaded && (
        <ClientSheet
          client={selected}
          workload={workloadFor(selected.cif, selected.name, matches)}
          matches={matches}
          matchesFailed={matchesFailed}
          onRetry={loadMatches}
          onClose={() => setSelectedId(null)}
          onEdit={() => { setSelectedId(null); handleEdit(selected) }}
          onDelete={() => { setSelectedId(null); setDeletingClient(selected) }}
        />
      )}

      {/* Modals */}
      {showForm && (
        <ClientFormModal
          client={editingClient}
          onClose={() => { setShowForm(false); setEditingClient(null) }}
          onSaved={handleSaved}
        />
      )}

      {showImport && (
        <ClientImportModal
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); loadClients() }}
        />
      )}

      {deletingClient && (
        <DeleteConfirm
          clientName={deletingClient.name}
          onConfirm={handleDelete}
          onCancel={() => { setDeletingClient(null); setDeleteError(false) }}
          deleting={deleteLoading}
          error={deleteError}
        />
      )}
    </main>
  )
}
