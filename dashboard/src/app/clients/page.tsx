'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
import Link from 'next/link'
import type { ClientProfile } from '@/lib/queries'
import { ayudasCompleteness, isAyudasFieldKey } from '@/lib/ayudas'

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

// ─── Workload ─────────────────────────────────────────────────────────────────

interface Workload {
  open: number
  overdue: number
  nextDeadline: string | null
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '')
}

function WorkloadBadge({ workload }: { workload?: Workload }) {
  if (!workload || workload.open === 0) {
    return (
      <span className="font-mono text-[10px] uppercase font-bold tracking-widest text-text-muted border border-border-light border-dashed px-2 py-1">
        Sin acciones
      </span>
    )
  }
  const label = `${workload.open} ${workload.open === 1 ? 'acción' : 'acciones'}`
  const due = workload.nextDeadline ? ` · vence ${formatShortDate(workload.nextDeadline)}` : ''
  return (
    <span
      className={`font-mono text-[10px] uppercase font-bold tracking-widest px-2 py-1 border ${workload.overdue > 0 ? 'bg-accent-danger text-bg-elevated border-accent-danger' : 'bg-bg-primary text-text-primary border-border-heavy'}`}
    >
      {label}{due}
      {workload.overdue > 0 && ` · ${workload.overdue} vencida${workload.overdue === 1 ? '' : 's'}`}
    </span>
  )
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
  aidCount,
  onEdit,
}: {
  client: ClientProfile
  workload?: Workload
  aidCount?: number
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

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <WorkloadBadge workload={workload} />
          {aidCount ? (
            <Link
              href={`/matches?view=ayudas&client=${encodeURIComponent(client.id)}`}
              className="font-mono text-[10px] font-bold uppercase tracking-widest border border-text-primary bg-text-primary text-bg-elevated px-2 py-0.5 hover:bg-bg-elevated hover:text-text-primary transition-colors"
            >
              {aidCount} {aidCount === 1 ? 'ayuda' : 'ayudas'} →
            </Link>
          ) : null}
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

        <p
          className="mt-3 font-mono text-[10px] uppercase tracking-widest text-text-secondary"
          title="Datos para comprobar requisitos de ayudas: facturación, constitución, tamaño, de minimis, AEAT/SS"
        >
          Datos para ayudas: {ayudasCompleteness(client.ayudas)}/5
        </p>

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
      <div className="border-t-2 border-border-heavy mt-2 font-mono text-[10px] uppercase font-bold tracking-widest bg-bg-primary">
          <button
            onClick={onEdit}
            className="w-full py-2 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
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

const PAGE_SIZE = 48

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('all')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [workloads, setWorkloads] = useState<Record<string, Workload>>({})
  const [aidCounts, setAidCounts] = useState<Record<string, number>>({})
  const [visible, setVisible] = useState(PAGE_SIZE)


  // Modal state
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editingClient, setEditingClient] = useState<ClientProfile | null>(null)
  const [focusField, setFocusField] = useState<string | null>(null)
  const [deepLinkDone, setDeepLinkDone] = useState(false)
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

  useEffect(() => {
    loadClients()
  }, [loadClients])

  // Deep link from an aid checklist: /clients?edit=<id>&field=<metadata key>
  useEffect(() => {
    if (deepLinkDone || loading || clients.length === 0) return
    setDeepLinkDone(true)
    const params = new URLSearchParams(window.location.search)
    const target = clients.find((c) => c.id === params.get('edit'))
    if (!target) return
    const field = params.get('field')
    setFocusField(isAyudasFieldKey(field) ? field : null)
    setEditingClient(target)
    setShowForm(true)
  }, [clients, loading, deepLinkDone])

  useEffect(() => {
    fetch('/api/matches/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.byClient) setWorkloads(data.byClient)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetch('/api/aid-matches?counts=1')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.byClient) setAidCounts(data.byClient)
      })
      .catch(() => {})
  }, [])

  // Filtering
  useEffect(() => {
    setVisible(PAGE_SIZE)
  }, [search, entityFilter])

  const filtered = clients.filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.cif.toLowerCase().includes(search.toLowerCase()) ||
      c.provincia?.toLowerCase().includes(search.toLowerCase()) ||
      c.cnaeCodes.some((code) => code.includes(search))

    const matchesEntity = entityFilter === 'all' || (c.entityType ?? 'otros') === entityFilter

    const matchesOverdue = !overdueOnly || (workloads[c.cif.toUpperCase()]?.overdue ?? 0) > 0

    return matchesSearch && matchesEntity && matchesOverdue
  })

  const overdueClients = clients.filter((c) => (workloads[c.cif.toUpperCase()]?.overdue ?? 0) > 0).length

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
    <main id="main-content" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
             <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Registros · Directorio
              </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Cartera Activa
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
              [+] NUEVO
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

            {/* Entity type filter */}
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setEntityFilter('all')} 
                className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${entityFilter === 'all' ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
              >
                Todos ({clients.length})
              </button>
              <button
                onClick={() => setOverdueOnly((v) => !v)}
                aria-pressed={overdueOnly}
                className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${overdueOnly ? 'bg-accent-danger text-bg-elevated border-accent-danger' : 'border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated'}`}
              >
                Con vencidas ({overdueClients})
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

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
            Recuperando Registros...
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
              SIN RESULTADOS · AJUSTE LOS PARÁMETROS
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              Pruebe con otro CIF, nombre o provincia, o elija otro tipo de entidad.
            </p>
            <button
              onClick={() => { setSearch(''); setEntityFilter('all') }}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.slice(0, visible).map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                workload={workloads[client.cif.toUpperCase()]}
                aidCount={aidCounts[client.id]}
                onEdit={() => handleEdit(client)}
              />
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

      {/* Modals */}
      {showForm && (
        <ClientFormModal
          client={editingClient}
          focusField={focusField}
          onClose={() => { setShowForm(false); setEditingClient(null); setFocusField(null) }}
          onSaved={handleSaved}
          onDelete={editingClient ? () => { setShowForm(false); setDeletingClient(editingClient); setEditingClient(null) } : undefined}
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
