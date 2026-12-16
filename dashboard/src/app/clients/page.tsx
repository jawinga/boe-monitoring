'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ClientFormModal from '@/components/ClientFormModal'
import ClientImportModal from '@/components/ClientImportModal'
import type { ClientProfile } from '@/lib/queries'
import { ayudasCompleteness, isAyudasFieldKey } from '@/lib/ayudas'
import {
  Badge,
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  Input,
  LinkButton,
  PageHeader,
  Skeleton,
  ToastProvider,
  useToast,
} from '@/components/ui'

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
    return <Badge>Sin acciones</Badge>
  }
  const label = `${workload.open} ${workload.open === 1 ? 'acción' : 'acciones'}`
  const due = workload.nextDeadline ? ` · vence ${formatShortDate(workload.nextDeadline)}` : ''
  // Red only when something is overdue (time pressure).
  return (
    <Badge tone={workload.overdue > 0 ? 'accent' : 'info'}>
      {label}{due}
      {workload.overdue > 0 && ` · ${workload.overdue} vencida${workload.overdue === 1 ? '' : 's'}`}
    </Badge>
  )
}

// ─── Datos para ayudas ────────────────────────────────────────────────────────

function AyudasProgress({ done }: { done: number }) {
  const complete = done >= 5
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      title="Datos para comprobar requisitos de ayudas: facturación, constitución, tamaño, de minimis, AEAT/SS"
    >
      <span className="flex gap-0.5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 w-4 rounded-full ${i < done ? (complete ? 'bg-success' : 'bg-ink') : 'bg-rule'}`} />
        ))}
      </span>
      <Badge tone={complete ? 'success' : 'neutral'}>
        {complete && <span aria-hidden="true">✔ </span>}Datos para ayudas: {done}/5
      </Badge>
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
    <Dialog
      open
      onClose={onCancel}
      title="Eliminar cliente"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} data-autofocus>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={deleting}>
            {deleting ? 'Eliminando…' : 'Eliminar cliente'}
          </Button>
        </>
      }
    >
      <p className="m-0 text-ink-2">
        ¿Confirma que quiere eliminar a <strong className="text-ink">{clientName}</strong>? Esta acción no se puede deshacer.
      </p>
      {error && (
        <p role="alert" className="m-0 mt-3 text-sm font-semibold text-accent">
          <span aria-hidden="true">✖ </span>No se ha podido eliminar el registro. Inténtelo de nuevo.
        </p>
      )}
    </Dialog>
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
    <Card
      as="article"
      headingLevel={2}
      kicker={client.cif}
      title={<span className="line-clamp-2" title={client.name}>{client.name}</span>}
      headerAside={client.entityType ? <Badge mono>{entityLabel(client.entityType)}</Badge> : undefined}
      flush
      className="flex h-full flex-col"
    >
      <div className="flex flex-1 flex-col gap-4 px-5 pb-5 pt-4 max-[480px]:px-4 max-[480px]:pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <WorkloadBadge workload={workload} />
          {aidCount ? (
            <LinkButton
              size="sm"
              variant="secondary"
              href={`/matches?view=ayudas&client=${encodeURIComponent(client.id)}`}
            >
              {aidCount} {aidCount === 1 ? 'ayuda' : 'ayudas'} →
            </LinkButton>
          ) : null}
        </div>

        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          {client.provincia && (
            <div className="min-w-0">
              <dt className="font-mono text-xs tracking-wider text-muted">Zona</dt>
              <dd className="m-0 truncate font-medium" title={client.provincia}>{client.provincia}</dd>
            </div>
          )}
          {client.taxRegime && (
            <div className="min-w-0">
              <dt className="font-mono text-xs tracking-wider text-muted">Fiscalidad</dt>
              <dd className="m-0 truncate font-medium">{regimeLabel(client.taxRegime)}</dd>
            </div>
          )}
          {client.convenioColectivo && (
            <div className="col-span-2 min-w-0">
              <dt className="font-mono text-xs tracking-wider text-muted">Convenio</dt>
              <dd className="m-0 truncate font-medium" title={client.convenioColectivo}>{client.convenioColectivo}</dd>
            </div>
          )}
        </dl>

        <AyudasProgress done={ayudasCompleteness(client.ayudas)} />

        <div className="border-t border-rule pt-3">
          <p className="m-0 mb-2 font-mono text-xs tracking-wider text-muted">Clasificación CNAE</p>
          {client.cnaeCodes.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
              {client.cnaeCodes.slice(0, 4).map((code) => (
                <li key={code}><Badge mono>{code}</Badge></li>
              ))}
              {client.cnaeCodes.length > 4 && (
                <li className="font-mono text-xs text-muted">+{client.cnaeCodes.length - 4}</li>
              )}
            </ul>
          ) : (
            <span className="text-sm text-muted">Sin CNAE</span>
          )}
        </div>

        <Button variant="secondary" block onClick={onEdit} aria-label={`Modificar ${client.name}`} className="mt-auto">
          Modificar
        </Button>
      </div>
    </Card>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <EmptyState
      title="Aún no tiene clientes"
      icon="§"
      action={
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" onClick={onImport}>Importar clientes desde CSV</Button>
          <Button variant="secondary" onClick={onAdd}>Añadir uno a uno</Button>
        </div>
      }
    >
      Suba un archivo CSV con su cartera (CIF, nombre, CNAE, provincia…) y le avisaremos de qué cambios
      del BOE afectan a cada cliente. También puede añadirlos uno a uno.
    </EmptyState>
  )
}

const PAGE_SIZE = 48

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  return (
    <ToastProvider>
      <ClientsPageInner />
    </ToastProvider>
  )
}

function ClientsPageInner() {
  const router = useRouter()
  const toast = useToast()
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
    toast({ title: editingClient ? 'Cliente actualizado' : 'Cliente guardado', tone: 'success' })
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
      toast({ title: 'Cliente eliminado', text: deletingClient.name, tone: 'success' })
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
    <main id="main-content" className="min-h-screen bg-bg text-ink">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          kicker="Registros · Directorio"
          title="Cartera activa"
          description={`${clients.length} ${clients.length === 1 ? 'cliente' : 'clientes'}`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setShowImport(true)}>Importar CSV</Button>
              <Button variant="primary" onClick={handleAdd}>Nuevo cliente</Button>
            </>
          }
        />

        {/* Search + Filters */}
        {clients.length > 0 && (
          <div className="mb-8 flex flex-col gap-4 rounded-lg border border-rule bg-surface p-4 lg:flex-row lg:items-end lg:justify-between">
            <Input
              label="Buscar"
              type="search"
              placeholder="Buscar por nombre, CIF, provincia o CNAE"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              wrapperClassName="w-full lg:max-w-sm"
            />

            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar clientes">
              <Chip pressed={entityFilter === 'all'} onClick={() => setEntityFilter('all')}>
                Todos ({clients.length})
              </Chip>
              <Chip pressed={overdueOnly} onClick={() => setOverdueOnly((v) => !v)}>
                Con vencidas ({overdueClients})
              </Chip>
              {Object.entries(typeCount).map(([type, count]) => (
                <Chip key={type} pressed={entityFilter === type} onClick={() => setEntityFilter(type)}>
                  {entityLabel(type)} ({count})
                </Chip>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div role="status">
            <span className="sr-only">Recuperando registros…</span>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-5">
                  <Skeleton width="40%" height={12} />
                  <Skeleton width="80%" height={22} />
                  <Skeleton width="60%" height={20} />
                  <Skeleton height={56} />
                  <Skeleton height={40} />
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div role="alert">
            <EmptyState
              icon="!"
              title="No se han podido cargar los clientes."
              action={<Button variant="primary" onClick={() => { setLoading(true); loadClients() }}>Reintentar</Button>}
            />
          </div>
        ) : clients.length === 0 ? (
          <EmptyClients onAdd={handleAdd} onImport={() => setShowImport(true)} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Sin resultados"
            action={<Button variant="secondary" onClick={() => { setSearch(''); setEntityFilter('all'); setOverdueOnly(false) }}>Limpiar filtros</Button>}
          >
            Pruebe con otro CIF, nombre o provincia, o elija otro tipo de entidad.
          </EmptyState>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
          <div className="mt-8 flex flex-col items-center gap-3">
            <span className="font-mono text-xs text-muted">Mostrando {visible} de {filtered.length}</span>
            <Button variant="secondary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
              Cargar más
            </Button>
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
          onImported={() => {
            toast({ title: 'Clientes importados', tone: 'success' })
            setShowImport(false)
            loadClients()
          }}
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
