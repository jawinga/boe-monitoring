'use client'

import { Suspense, useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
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
          Atención
        </div>
        <h3 className="font-serif text-2xl font-bold uppercase text-text-primary">Eliminar cliente</h3>
        <p className="mt-2 text-sm font-sans text-text-secondary leading-relaxed border-l-[3px] border-text-primary pl-3 bg-bg-primary p-2">
          ¿Seguro que quiere eliminar a <strong className="text-text-primary font-bold">{clientName}</strong>? Esta acción no se puede deshacer.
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

// ─── Clients table (dense, sortable) ─────────────────────────────────────────

type ClientSortKey = 'name' | 'cif' | 'entity' | 'provincia' | 'employees' | 'open'

function ClientsTable({
  clients,
  openCounts,
  onEdit,
  onDelete,
}: {
  clients: ClientProfile[]
  openCounts: Record<string, number> | null
  onEdit: (c: ClientProfile) => void
  onDelete: (c: ClientProfile) => void
}) {
  const [sort, setSort] = useState<{ key: ClientSortKey; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' })

  const sorted = [...clients].sort((a, b) => {
    const dir = sort.dir === 'asc' ? 1 : -1
    switch (sort.key) {
      case 'name': return dir * a.name.localeCompare(b.name, 'es')
      case 'cif': return dir * a.cif.localeCompare(b.cif)
      case 'entity': return dir * (a.entityType ?? '').localeCompare(b.entityType ?? '')
      case 'provincia': return dir * (a.provincia ?? '').localeCompare(b.provincia ?? '', 'es')
      case 'employees': return dir * (a.numEmployees - b.numEmployees)
      case 'open': return dir * ((openCounts?.[a.cif] ?? 0) - (openCounts?.[b.cif] ?? 0))
    }
  })

  const cols: [ClientSortKey, string][] = [
    ['name', 'Cliente'],
    ['cif', 'CIF'],
    ['entity', 'Tipo'],
    ['provincia', 'Provincia'],
    ['employees', 'Empleados'],
    ['open', 'Acciones abiertas'],
  ]

  return (
    <div className="overflow-x-auto border-2 border-border-heavy bg-bg-elevated">
      <table className="w-full border-collapse text-left font-sans text-sm">
        <caption className="sr-only">Clientes, ordenables por columna</caption>
        <thead className="bg-bg-primary font-mono text-[10px] uppercase tracking-widest text-text-secondary">
          <tr>
            {cols.map(([key, label]) => (
              <th key={key} scope="col" aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))}
                  className="flex items-center gap-1 font-bold uppercase tracking-widest cursor-pointer hover:text-text-primary"
                >
                  {label}<span aria-hidden="true">{sort.key === key ? (sort.dir === 'asc' ? '↑' : '↓') : ''}</span>
                </button>
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-light">
          {sorted.map((c) => {
            const open = openCounts ? (openCounts[c.cif] ?? 0) : null
            return (
              <tr key={c.id} className="hover:bg-bg-primary">
                <td className="px-3 py-2">
                  <button type="button" onClick={() => onEdit(c)} className="text-left font-bold cursor-pointer hover:underline">{c.name}</button>
                  {c.cnaeCodes.length > 0 && (
                    <span className="block font-mono text-[10px] text-text-muted">CNAE {c.cnaeCodes.slice(0, 3).join(', ')}{c.cnaeCodes.length > 3 ? '…' : ''}</span>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{c.cif}</td>
                <td className="px-3 py-2">{entityLabel(c.entityType)}</td>
                <td className="px-3 py-2">{c.provincia ?? '—'}</td>
                <td className="px-3 py-2 font-mono text-xs">{c.numEmployees}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  {open === null ? (
                    <span title="No se han podido cargar las acciones">—</span>
                  ) : open > 0 ? (
                    <Link href={`/matches?search=${encodeURIComponent(c.cif)}`} className="font-bold underline">{open}</Link>
                  ) : (
                    <span className="text-text-muted">0</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <button type="button" onClick={() => onEdit(c)} className="mr-2 border border-border-heavy px-2 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer hover:bg-text-primary hover:text-bg-elevated">Editar</button>
                  <button type="button" onClick={() => onDelete(c)} aria-label={`Eliminar ${c.name}`} className="border border-border-light px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-accent-danger cursor-pointer hover:border-accent-danger hover:bg-accent-danger hover:text-bg-elevated">Eliminar</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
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

function ClientsPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [openCounts, setOpenCounts] = useState<Record<string, number> | null>(null)
  const [clients, setClients] = useState<ClientProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('all')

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

  // Open actions per client (real data; shown as "—" if it cannot be loaded)
  useEffect(() => {
    fetch('/api/matches')
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then((data: { clientCIF: string; status: string }[]) => {
        const counts: Record<string, number> = {}
        for (const m of data) if (m.status === 'pendiente' || m.status === 'en_curso') counts[m.clientCIF] = (counts[m.clientCIF] ?? 0) + 1
        setOpenCounts(counts)
      })
      .catch(() => setOpenCounts(null))
  }, [])

  // Cmd+K "Nuevo cliente" deep link
  useEffect(() => {
    if (searchParams.get('nuevo') === '1') { setEditingClient(null); setShowForm(true) }
  }, [searchParams])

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

      <div className="mx-auto max-w-[1200px] px-6 py-8">
        {/* Header */}
        <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
             <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
                Cartera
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
              + Nuevo cliente
            </button>
          </div>
        </header>

        {/* Search + Filters */}
        {clients.length > 0 && (
          <div className="mb-4 p-4 border border-border-heavy bg-bg-elevated gap-4 flex flex-col lg:flex-row justify-between lg:items-center">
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

        {!loading && !error && clients.length > 0 && openCounts === null && (
          <p role="alert" className="mb-4 border border-accent-warning bg-accent-warning-bg px-3 py-2 font-sans text-sm text-accent-warning">
            No se han podido cargar las acciones abiertas por cliente; esa columna aparece como «—».
          </p>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
            Cargando clientes…
          </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-danger font-bold mb-4">
              No se han podido cargar los clientes. Esto no significa que su cartera esté vacía.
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
              Ningún cliente coincide con estos filtros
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
          <ClientsTable
            clients={filtered}
            openCounts={openCounts}
            onEdit={handleEdit}
            onDelete={(c) => setDeletingClient(c)}
          />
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

export default function ClientsPage() {
  return (
    <Suspense fallback={<p role="status" className="py-24 text-center font-mono text-sm uppercase tracking-widest">Cargando clientes…</p>}>
      <ClientsPageInner />
    </Suspense>
  )
}
