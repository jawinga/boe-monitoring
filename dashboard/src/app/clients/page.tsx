'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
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
    return <span className="inline-block rounded-full bg-bg-primary px-4 py-1.5 text-sm font-bold text-text-muted">Sin acciones</span>
  }
  const label = `${workload.open} ${workload.open === 1 ? 'acción' : 'acciones'}`
  const due = workload.nextDeadline ? ` · vence ${formatShortDate(workload.nextDeadline)}` : ''
  return (
    <span
      className={`inline-block rounded-full px-4 py-1.5 text-sm font-extrabold ${workload.overdue > 0 ? 'bg-terracotta text-white' : 'bg-ochre text-text-primary'}`}
    >
      {label}{due}
      {workload.overdue > 0 && ` · ${workload.overdue} ${workload.overdue === 1 ? 'vencida' : 'vencidas'}`}
    </span>
  )
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

const AVATAR_TONES = ['bg-terracotta text-white', 'bg-ochre text-text-primary', 'bg-bg-dark text-text-inverse', 'bg-accent-success text-white']
const CARD_TONES = ['bg-peach', 'bg-butter', 'bg-sage', 'bg-sand']

function toneIndex(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997
  return h % 4
}

function ClientAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <div
      className={`flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full font-display text-2xl font-extrabold select-none ${AVATAR_TONES[toneIndex(name)]}`}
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
        className="w-full max-w-sm rounded-[2rem] bg-bg-elevated p-7 shadow-lift"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 inline-block rounded-full bg-accent-danger-bg px-4 py-1 font-sans text-xs font-bold text-accent-danger">
          Atención
        </div>
        <h3 className="font-display text-3xl font-extrabold text-text-primary">Eliminar cliente</h3>
        <p className="mt-3 rounded-2xl bg-bg-primary p-4 text-base font-sans text-text-secondary leading-relaxed">
          ¿Seguro que quieres eliminar a <strong className="text-text-primary font-bold">{clientName}</strong>? Esta acción no se puede deshacer.
        </p>
        {error && (
          <p role="alert" className="mt-3 font-sans text-xs font-bold text-accent-danger">
            No se ha podido eliminar el cliente. Inténtalo de nuevo.
          </p>
        )}
        <div className="mt-6 flex items-center justify-end gap-4">
          <button
            onClick={onCancel}
            className="font-sans text-xs font-bold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="font-sans text-sm font-bold bg-terracotta text-white px-6 py-2.5 hover:bg-terracotta-deep transition-colors cursor-pointer disabled:opacity-50"
          >
            {deleting ? 'Eliminando…' : 'Sí, eliminar'}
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
  onEdit,
}: {
  client: ClientProfile
  workload?: Workload
  onEdit: () => void
}) {
  return (
    <div className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] shadow-warm transition-all hover:-translate-y-1 hover:shadow-lift ${CARD_TONES[toneIndex(client.name)]}`}>
      <div className="p-6">
        <div className="mb-5 flex items-start gap-4">
          <ClientAvatar name={client.name} />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-2xl font-extrabold leading-tight line-clamp-2" title={client.name}>
              {client.name}
            </h3>
            <p className="mt-1 text-sm font-bold text-text-secondary">{client.cif}</p>
          </div>
        </div>

        <div className="mb-5">
          <WorkloadBadge workload={workload} />
        </div>

        <dl className="grid grid-cols-2 gap-2 text-sm">
          {client.provincia && (
            <div className="rounded-2xl bg-bg-elevated/80 p-3">
              <dt className="text-xs font-bold text-text-muted">Provincia</dt>
              <dd className="truncate font-extrabold" title={client.provincia}>{client.provincia}</dd>
            </div>
          )}
          {client.taxRegime && (
            <div className="rounded-2xl bg-bg-elevated/80 p-3">
              <dt className="text-xs font-bold text-text-muted">Fiscalidad</dt>
              <dd className="truncate font-extrabold">{regimeLabel(client.taxRegime)}</dd>
            </div>
          )}
          {client.convenioColectivo && (
            <div className="col-span-2 rounded-2xl bg-bg-elevated/80 p-3">
              <dt className="text-xs font-bold text-text-muted">Convenio</dt>
              <dd className="truncate font-extrabold">{client.convenioColectivo}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5">
          <p className="mb-2 text-xs font-bold text-text-muted">Actividad (CNAE)</p>
          {client.cnaeCodes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {client.cnaeCodes.slice(0, 4).map((code) => (
                <span key={code} className="rounded-full bg-bg-elevated px-3 py-0.5 text-xs font-extrabold">{code}</span>
              ))}
              {client.cnaeCodes.length > 4 && (
                <span className="py-0.5 text-xs font-bold text-text-secondary">+{client.cnaeCodes.length - 4}</span>
              )}
            </div>
          ) : (
            <span className="text-sm text-text-secondary">Sin CNAE</span>
          )}
        </div>
      </div>

      <div className="flex gap-2 p-4 pt-0">
        <Link
          href={`/matches?search=${encodeURIComponent(client.name)}`}
          className="flex-1 rounded-full bg-terracotta py-2.5 text-center text-sm font-extrabold text-white transition-colors hover:bg-terracotta-deep"
        >
          Ver acciones
        </Link>
        <button
          onClick={onEdit}
          className="flex-1 rounded-full bg-bg-elevated py-2.5 text-sm font-extrabold transition-colors hover:bg-ochre cursor-pointer"
        >
          Editar
        </button>
      </div>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[2.5rem] bg-butter py-20 px-6 text-center">
      <h3 className="font-display text-5xl font-extrabold text-text-primary mb-4">Todavía no tienes clientes</h3>
      <p className="max-w-md font-sans text-lg text-text-secondary leading-relaxed mb-8">
        Sube un archivo CSV con tu cartera (CIF, nombre, CNAE, provincia…) y te avisaremos de qué cambios
        del BOE afectan a cada cliente. También puedes añadirlos uno a uno.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={onImport}
          className="font-sans text-base font-extrabold bg-terracotta text-white px-8 py-3.5 hover:bg-terracotta-deep transition-colors cursor-pointer"
        >
          Importar clientes desde CSV
        </button>
        <button
          onClick={onAdd}
          className="font-sans text-base font-extrabold bg-bg-elevated text-text-primary px-8 py-3.5 hover:bg-ochre transition-colors cursor-pointer"
        >
          + Añadir uno a uno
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
  const [visible, setVisible] = useState(PAGE_SIZE)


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

  useEffect(() => {
    loadClients()
  }, [loadClients])

  useEffect(() => {
    fetch('/api/matches/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.byClient) setWorkloads(data.byClient)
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
    <main id="main-content" className="min-h-screen bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1240px] px-6 pb-4 pt-4">
        {/* Header */}
        <header className="mb-10 relative overflow-hidden rounded-[2.5rem] bg-sage text-text-primary px-8 py-10 md:px-12 md:py-12">
          <div aria-hidden className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/25" />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-base font-bold opacity-90">Tu cartera</p>
              <h1 className="font-display text-6xl font-extrabold leading-[0.95] md:text-7xl" style={{ color: 'inherit' }}>Clientes</h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-white/80 px-5 py-2 text-base font-extrabold text-text-primary">{clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}</span>
              <button
                onClick={handleAdd}
                className="rounded-full bg-terracotta px-6 py-3 text-base font-extrabold text-white shadow-warm transition-colors hover:bg-terracotta-deep cursor-pointer"
              >
                + Nuevo cliente
              </button>
            </div>
          </div>
        </header>

        {/* Search + Filters */}
        {clients.length > 0 && (
          <div className="mb-10 p-4 rounded-[2rem] bg-bg-elevated shadow-warm gap-4 flex flex-col lg:flex-row justify-between lg:items-center">
            {/* Search */}
            <div className="font-sans text-sm w-full lg:w-1/3">
              <input
                type="text"
                placeholder="Buscar por nombre, CIF, provincia o CNAE"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-line bg-bg-primary px-5 py-3 placeholder-text-muted text-text-primary outline-none focus:border-terracotta transition-colors "
              />
            </div>

            {/* Entity type filter */}
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setEntityFilter('all')} 
                className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${entityFilter === 'all' ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
              >
                Todos ({clients.length})
              </button>
              <button
                onClick={() => setOverdueOnly((v) => !v)}
                aria-pressed={overdueOnly}
                className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${overdueOnly ? 'bg-accent-danger text-bg-elevated border-accent-danger' : 'border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated'}`}
              >
                Con vencidas ({overdueClients})
              </button>
              {Object.entries(typeCount).map(([type, count]) => (
                <button 
                  key={type} 
                  onClick={() => setEntityFilter(type)} 
                  className={`font-sans text-xs font-bold px-4 py-1.5 border transition-colors ${entityFilter === type ? 'bg-terracotta text-white border-terracotta' : 'border-border-light text-text-secondary hover:border-terracotta hover:text-text-primary'}`}
                >
                  {entityLabel(type)} ({count})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-display text-2xl font-extrabold text-text-secondary animate-pulse rounded-[2rem] bg-sand">
            Recuperando Registros...
          </div>
        ) : error ? (
          <div role="alert" className="rounded-[2rem] bg-accent-danger-bg p-12 text-center">
            <p className="font-display text-2xl text-accent-danger font-extrabold mb-4">
              No se han podido cargar los clientes.
            </p>
            <button
              onClick={() => { setLoading(true); loadClients() }}
              className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : clients.length === 0 ? (
          <EmptyClients onAdd={handleAdd} onImport={() => setShowImport(true)} />
        ) : filtered.length === 0 ? (
          <div className="rounded-[2rem] bg-bg-elevated shadow-warm p-14 text-center">
            <p className="font-display text-2xl text-text-primary font-extrabold mb-2">
              Ningún cliente coincide con tu búsqueda
            </p>
            <p className="font-sans text-sm text-text-secondary mb-4">
              Pruebe con otro CIF, nombre o provincia, o elija otro tipo de entidad.
            </p>
            <button
              onClick={() => { setSearch(''); setEntityFilter('all') }}
              className="font-sans text-sm font-bold px-6 py-2.5 bg-terracotta text-white hover:bg-terracotta-deep transition-colors cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visible).map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                workload={workloads[client.cif.toUpperCase()]}
                onEdit={() => handleEdit(client)}
              />
            ))}
          </div>
        )}
        {!loading && filtered.length > visible && (
          <div className="mt-8 flex flex-col items-center gap-3 font-sans text-xs font-bold ">
            <span className="text-text-secondary">Mostrando {visible} de {filtered.length}</span>
            <button
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
              className="rounded-full bg-terracotta px-8 py-3 text-sm font-bold text-white cursor-pointer hover:bg-terracotta-deep"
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
          onClose={() => { setShowForm(false); setEditingClient(null) }}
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
