'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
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
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold select-none"
      style={{ backgroundColor: '#dbeafe', color: '#1E40AF' }}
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
}: {
  clientName: string
  onConfirm: () => void
  onCancel: () => void
  deleting: boolean
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 shadow-xl"
        style={{ backgroundColor: '#ffffff' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: '#fef2f2' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>
        <h3 className="text-base font-bold" style={{ color: '#1a1a1a' }}>Eliminar cliente</h3>
        <p className="mt-2 text-sm" style={{ color: '#6b7280', lineHeight: 1.6 }}>
          ¿Seguro que quieres eliminar a <strong style={{ color: '#1a1a1a' }}>{clientName}</strong>? Esta acción no se puede deshacer y eliminará también sus coincidencias asociadas.
        </p>
        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer"
            style={{ color: '#6b7280', backgroundColor: '#f5f5f4' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e5e5e5' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#f5f5f4' }}
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: '#dc2626' }}
            onMouseEnter={(e) => { if (!deleting) e.currentTarget.style.backgroundColor = '#b91c1c' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#dc2626' }}
          >
            {deleting ? 'Eliminando...' : 'Eliminar'}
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
  onDelete,
}: {
  client: ClientProfile
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div
      className="group rounded-xl p-5 transition-shadow duration-200 hover:shadow-md"
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e5e5',
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
      }}
    >
      {/* Header */}
      <div className="mb-3 flex items-start gap-3">
        <ClientAvatar name={client.name} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate" style={{ color: '#1a1a1a' }}>
            {client.name}
          </p>
          <p className="font-mono text-xs" style={{ color: '#9ca3af' }}>{client.cif}</p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <button
            onClick={onEdit}
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer"
            style={{ color: '#6b7280' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#dbeafe'; e.currentTarget.style.color = '#1E40AF' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#6b7280' }}
            aria-label={`Editar ${client.name}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer"
            style={{ color: '#6b7280' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fef2f2'; e.currentTarget.style.color = '#dc2626' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#6b7280' }}
            aria-label={`Eliminar ${client.name}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>

        {client.entityType && (
          <span
            className="flex-shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
          >
            {entityLabel(client.entityType)}
          </span>
        )}
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        {client.provincia && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Provincia</p>
            <p style={{ color: '#374151' }}>{client.provincia}</p>
          </div>
        )}
        {client.comunidad && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>CCAA</p>
            <p style={{ color: '#374151' }}>{client.comunidad}</p>
          </div>
        )}
        {client.taxRegime && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Régimen fiscal</p>
            <p style={{ color: '#374151' }}>{regimeLabel(client.taxRegime)}</p>
          </div>
        )}
        {client.numEmployees > 0 && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Empleados</p>
            <p style={{ color: '#374151' }}>{client.numEmployees}</p>
          </div>
        )}
        {client.convenioColectivo && (
          <div className="col-span-2">
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Convenio colectivo</p>
            <p className="truncate" style={{ color: '#374151' }}>{client.convenioColectivo}</p>
          </div>
        )}
      </div>

      {/* CNAE codes */}
      {client.cnaeCodes.length > 0 && (
        <div
          className="mt-3 flex flex-wrap gap-1 pt-3"
          style={{ borderTop: '1px solid #f5f5f4' }}
        >
          {client.cnaeCodes.slice(0, 6).map((code) => (
            <span
              key={code}
              className="rounded px-1.5 py-0.5 font-mono text-[10px]"
              style={{ backgroundColor: '#dbeafe', color: '#1e40af' }}
            >
              {code}
            </span>
          ))}
          {client.cnaeCodes.length > 6 && (
            <span className="text-[10px]" style={{ color: '#9ca3af' }}>
              +{client.cnaeCodes.length - 6} más
            </span>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients({ onAdd }: { onAdd: () => void }) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl py-20 text-center"
      style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
    >
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl"
        style={{ backgroundColor: '#dbeafe' }}
        aria-hidden="true"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1E40AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      <h3 className="text-base font-semibold" style={{ color: '#1a1a1a' }}>Sin clientes aún</h3>
      <p className="mt-1.5 max-w-xs text-sm" style={{ color: '#6b7280', lineHeight: 1.6 }}>
        Añade clientes a tu cartera para comenzar a recibir alertas normativas personalizadas.
      </p>
      <button
        onClick={onAdd}
        className="mt-5 rounded-lg px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
        style={{ backgroundColor: '#1E40AF' }}
        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#1e3a8a' }}
        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#1E40AF' }}
      >
        + Añadir primer cliente
      </button>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('all')

  // Modal state
  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] = useState<ClientProfile | null>(null)
  const [deletingClient, setDeletingClient] = useState<ClientProfile | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const loadClients = useCallback(async () => {
    try {
      const res = await fetch('/api/clients')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (res.ok) {
        const data = await res.json()
        setClients(Array.isArray(data) ? data : [])
      }
    } catch {
      // silently fail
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
    try {
      const res = await fetch(`/api/clients?id=${deletingClient.id}`, { method: 'DELETE' })
      if (res.ok) {
        setDeletingClient(null)
        loadClients()
      }
    } catch {
      // silently fail
    } finally {
      setDeleteLoading(false)
    }
  }

  const filterBtnBase: React.CSSProperties = {
    border: '1px solid #e5e5e5',
    borderRadius: '9999px',
    padding: '4px 14px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 200ms',
  }

  function filterStyle(active: boolean): React.CSSProperties {
    return active
      ? { ...filterBtnBase, backgroundColor: '#1E40AF', color: '#ffffff', borderColor: '#1E40AF' }
      : { ...filterBtnBase, backgroundColor: '#ffffff', color: '#6b7280' }
  }

  // User placeholder for navbar (client-side page)
  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Header */}
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
              Cartera de clientes
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
              {clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}
              {totalEmployees > 0 && ` · ${totalEmployees.toLocaleString('es-ES')} empleados en cartera`}
            </p>
          </div>
          <button
            onClick={handleAdd}
            className="flex-shrink-0 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            style={{ backgroundColor: '#1E40AF' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#1e3a8a' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#1E40AF' }}
            aria-label="Añadir nuevo cliente"
          >
            + Nuevo cliente
          </button>
        </header>

        {/* Search + Filters */}
        {clients.length > 0 && (
          <div className="mb-6 space-y-4">
            {/* Search */}
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2"
                width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Buscar por nombre, CIF, provincia o código CNAE..."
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

            {/* Entity type filter */}
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setEntityFilter('all')} style={filterStyle(entityFilter === 'all')}>
                Todos ({clients.length})
              </button>
              {Object.entries(typeCount).map(([type, count]) => (
                <button key={type} onClick={() => setEntityFilter(type)} style={filterStyle(entityFilter === type)}>
                  {entityLabel(type)} ({count})
                </button>
              ))}
            </div>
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
        ) : clients.length === 0 ? (
          <EmptyClients onAdd={handleAdd} />
        ) : filtered.length === 0 ? (
          <div
            className="rounded-xl p-12 text-center"
            style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
          >
            <p className="text-sm" style={{ color: '#9ca3af' }}>
              No se encontraron clientes con los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((client) => (
              <ClientCard
                key={client.id}
                client={client}
                onEdit={() => handleEdit(client)}
                onDelete={() => setDeletingClient(client)}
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
        />
      )}

      {deletingClient && (
        <DeleteConfirm
          clientName={deletingClient.name}
          onConfirm={handleDelete}
          onCancel={() => setDeletingClient(null)}
          deleting={deleteLoading}
        />
      )}
    </main>
  )
}
