'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
import { ErrorState, LoadingState, EmptyFiltered } from '@/components/DataState'
import { countClients } from '@/lib/labels'
import type { ClientProfile } from '@/lib/queries'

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
  simplificado: 'Simplificado',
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
  clientName: string
  onConfirm: () => void
  onCancel: () => void
  deleting: boolean
  error: string | null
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
          Atención
        </div>
        <h3 className="font-serif text-2xl font-bold uppercase text-text-primary">Eliminar cliente</h3>
        <p className="mt-2 text-sm font-sans text-text-secondary leading-relaxed border-l-[3px] border-text-primary pl-3 bg-bg-primary p-2">
          ¿Seguro que quieres eliminar a <strong className="text-text-primary font-bold">{clientName}</strong>? Se borrarán también sus acciones y no se puede deshacer.
        </p>
        {error && <p role="alert" className="mt-3 text-sm font-bold text-accent-danger">{error}</p>}
        <div className="mt-6 flex items-center justify-end gap-4">
          <button
            onClick={onCancel}
            className="font-mono text-xs font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="font-mono text-xs font-bold uppercase tracking-widest bg-accent-danger text-bg-elevated px-4 py-2 border border-accent-danger hover:bg-bg-elevated hover:text-accent-danger transition-colors cursor-pointer disabled:opacity-50"
          >
            {deleting ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Client card ──────────────────────────────────────────────────────────────

function ClientCard({
  client,
  onEdit,
}: {
  client: ClientProfile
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

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-px bg-border-light border border-border-light">
          {client.provincia && (
            <div className="bg-bg-primary p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-1">Provincia</p>
              <p className="font-sans text-xs font-bold truncate" title={client.provincia}>{client.provincia}</p>
            </div>
          )}
          {client.taxRegime && (
            <div className="bg-bg-primary p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-1">Régimen fiscal</p>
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
          <p className="font-mono text-[9px] uppercase tracking-widest text-text-secondary mb-2">Actividad (CNAE)</p>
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
             <span className="font-mono text-[10px] italic text-text-secondary">Sin actividad indicada</span>
          )}
        </div>
      </div>
      
      {/* Actions footer: delete lives inside the edit dialog, not on every card */}
      <div className="border-t-2 border-border-heavy mt-2 font-mono text-[10px] uppercase font-bold tracking-widest bg-bg-primary">
        <button
          onClick={onEdit}
          className="w-full py-2 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
        >
          Editar cliente
        </button>
      </div>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center border-2 border-dashed border-border-heavy bg-bg-primary py-20 px-4 text-center">
      <h3 className="font-serif text-4xl font-bold text-text-primary mb-4">Aún no tienes clientes</h3>
      <p className="max-w-md font-sans text-sm text-text-secondary leading-relaxed mb-8">
        Añade a tus clientes para que Opeflux te avise de qué normas del BOE les afectan y qué hay que hacer.
        Lo más rápido es importarlos desde un CSV (por ejemplo, una exportación de tu programa de gestión).
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <button
          onClick={onImport}
          className="font-mono text-sm uppercase font-bold bg-text-primary text-bg-elevated px-8 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
        >
          Importar desde CSV
        </button>
        <button
          onClick={onAdd}
          className="font-mono text-sm uppercase font-bold border border-text-primary px-8 py-3 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
        >
          Añadir un cliente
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
  const [loadError, setLoadError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('all')

  // Modal state
  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] = useState<ClientProfile | null>(null)
  const [deletingClient, setDeletingClient] = useState<ClientProfile | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadClients = useCallback(async () => {
    setLoadError(null)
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
      setLoadError('No se han podido cargar los clientes.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadClients()
  }, [loadClients])

  // Filtering
  const filtered = clients.filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.cif.toLowerCase().includes(search.toLowerCase()) ||
      c.provincia?.toLowerCase().includes(search.toLowerCase()) ||
      c.cnaeCodes.some((code) => code.includes(search))

    const matchesEntity = entityFilter === 'all' || (c.entityType ?? 'otros') === entityFilter

    return matchesSearch && matchesEntity
  })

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
    setDeleteError(null)
    try {
      const res = await fetch(`/api/clients?id=${deletingClient.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setDeletingClient(null)
      setShowForm(false)
      setEditingClient(null)
      loadClients()
    } catch {
      setDeleteError('No se ha podido eliminar el cliente. Inténtalo de nuevo.')
    } finally {
      setDeleteLoading(false)
    }
  }

  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main id="main" className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
             <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Tu cartera
              </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Clientes
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
            <div className="text-right">
              <p className="text-text-secondary mb-1">Total</p>
              <p className="font-bold text-text-primary">{countClients(clients.length)}</p>
            </div>
            <button
              onClick={() => setShowImport(true)}
              className="border border-text-primary px-4 py-2 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Importar CSV
            </button>
            <button
              onClick={handleAdd}
              className="bg-text-primary text-bg-elevated px-4 py-2 border border-text-primary hover:bg-bg-primary hover:text-text-primary transition-colors cursor-pointer"
            >
              Nuevo cliente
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
                placeholder="Buscar por nombre, CIF, provincia o código CNAE" aria-label="Buscar clientes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors"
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
          <LoadingState label="Cargando clientes…" />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => { setLoading(true); loadClients() }} />
        ) : clients.length === 0 ? (
          <EmptyClients onAdd={handleAdd} onImport={() => setShowImport(true)} />
        ) : filtered.length === 0 ? (
          <EmptyFiltered what="cliente" onClear={() => { setSearch(''); setEntityFilter('all') }} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                onEdit={() => handleEdit(client)}
              />
            ))}
          </div>
        )}
      </div>

      <Footer />

      {/* Modals */}
      {showForm && (
        <ClientFormModal
          client={editingClient}
          onClose={() => { setShowForm(false); setEditingClient(null) }}
          onSaved={handleSaved}
          onDelete={editingClient ? () => { setDeletingClient(editingClient); setShowForm(false) } : undefined}
        />
      )}

      {showImport && (
        <ClientImportModal
          onClose={() => setShowImport(false)}
          onImported={loadClients}
        />
      )}

      {deletingClient && (
        <DeleteConfirm
          clientName={deletingClient.name}
          onConfirm={handleDelete}
          onCancel={() => setDeletingClient(null)}
          deleting={deleteLoading}
          error={deleteError}
        />
      )}
    </main>
  )
}
