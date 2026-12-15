'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ClientProfile, ClientWorkload } from '@/lib/queries'
import EClientForm, { ENTITY_TYPES } from '../_components/EClientForm'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LinkButtonClass,
  PageHeader,
  SearchInput,
  Skeleton,
  Tabs,
  formatDate,
  plural,
  todayIso,
} from '../_components/ui'

const entityLabel = (v: string | null) => ENTITY_TYPES.find((t) => t.value === v)?.label ?? v ?? '—'

function WorkloadCell({ w }: { w?: ClientWorkload }) {
  if (!w || w.open === 0) return <span className="text-ve-muted">Sin acciones</span>
  return (
    <div>
      <span className="font-medium text-ve-ink">{plural(w.open, 'acción', 'acciones')}</span>
      {w.overdue > 0 && (
        <span className="ml-2 rounded-full bg-ve-danger-soft px-2 py-0.5 text-xs font-medium text-ve-danger">
          {plural(w.overdue, 'vencida', 'vencidas')}
        </span>
      )}
      {w.nextDeadline && (
        <p className="text-xs text-ve-muted">
          {w.nextDeadline < todayIso() ? 'Venció' : 'Vence'} el {formatDate(w.nextDeadline)}
        </p>
      )}
    </div>
  )
}

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientProfile[] | null>(null)
  const [workloads, setWorkloads] = useState<Record<string, ClientWorkload>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [workloadError, setWorkloadError] = useState(false)
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState('todos')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [editing, setEditing] = useState<ClientProfile | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setWorkloadError(false)
    try {
      const res = await fetch('/api/clients')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setClients((await res.json()) as ClientProfile[])
    } catch {
      setError('No se ha podido cargar la cartera de clientes.')
      setLoading(false)
      return
    }
    setLoading(false)
    try {
      const res = await fetch('/api/matches/stats')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const s = (await res.json()) as { byClient: Record<string, ClientWorkload> }
      setWorkloads(s.byClient ?? {})
    } catch {
      setWorkloadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const entityTabs = useMemo(() => {
    const all = clients ?? []
    const present = ENTITY_TYPES.filter((t) => all.some((c) => c.entityType === t.value))
    return [
      { value: 'todos', label: 'Todos', count: all.length },
      ...present.map((t) => ({
        value: t.value,
        label: t.label,
        count: all.filter((c) => c.entityType === t.value).length,
      })),
    ]
  }, [clients])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (clients ?? []).filter((c) => {
      if (entity !== 'todos' && c.entityType !== entity) return false
      if (overdueOnly && (workloads[c.cif.toUpperCase()]?.overdue ?? 0) === 0) return false
      if (!term) return true
      return [c.name, c.cif, c.provincia ?? '', c.comunidad ?? '', c.convenioColectivo ?? '', c.cnaeCodes.join(' ')].some(
        (f) => f.toLowerCase().includes(term),
      )
    })
  }, [clients, search, entity, overdueOnly, workloads])

  const overdueClients = (clients ?? []).filter((c) => (workloads[c.cif.toUpperCase()]?.overdue ?? 0) > 0).length
  const filtersOn = search.trim() !== '' || entity !== 'todos' || overdueOnly

  return (
    <div className="space-y-8">
      <PageHeader
        title="Clientes"
        subtitle={clients ? plural(clients.length, 'cliente en tu cartera', 'clientes en tu cartera') : 'Tu cartera'}
        actions={
          <>
            <Link href="/clients" className={LinkButtonClass()}>
              Importar CSV
            </Link>
            <Button variant="primary" onClick={() => setAdding(true)}>
              Añadir cliente
            </Button>
          </>
        }
      />

      {clients && clients.length > 0 && (
        <div className="space-y-4">
          <Tabs
            label="Filtrar por tipo de entidad"
            value={entity}
            onChange={setEntity}
            options={entityTabs}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={search}
              onChange={setSearch}
              label="Buscar clientes"
              placeholder="Buscar por nombre, CIF, provincia, convenio o CNAE"
            />
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ve-body">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="h-4 w-4 accent-[#635BFF]"
              />
              Con acciones vencidas{!workloadError && ` (${overdueClients})`}
            </label>
          </div>
        </div>
      )}

      {workloadError && (
        <p role="alert" className="rounded-lg bg-ve-danger-soft px-4 py-2.5 text-sm text-ve-danger">
          No se ha podido cargar la carga de trabajo por cliente.{' '}
          <button type="button" onClick={() => void load()} className="cursor-pointer font-medium underline">
            Reintentar
          </button>
        </p>
      )}

      {loading && !clients ? (
        <Skeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (clients?.length ?? 0) === 0 ? (
        <EmptyState
          title="Aún no hay clientes"
          hint="Añade tu primer cliente o importa tu cartera desde un CSV. Con su actividad y su ubicación, Opeflux te avisa de lo que le afecta."
          action={
            <div className="flex gap-2">
              <Link href="/clients" className={LinkButtonClass()}>
                Importar CSV
              </Link>
              <Button variant="primary" onClick={() => setAdding(true)}>
                Añadir cliente
              </Button>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Ningún cliente coincide"
          hint="Prueba con otro texto o quita los filtros."
          action={
            filtersOn ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('')
                  setEntity('todos')
                  setOverdueOnly(false)
                }}
              >
                Limpiar filtros
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-ve-line bg-ve-soft/60 text-xs font-medium text-ve-muted">
                  <th scope="col" className="px-5 py-3">Cliente</th>
                  <th scope="col" className="px-3 py-3">Tipo</th>
                  <th scope="col" className="px-3 py-3">Ubicación</th>
                  <th scope="col" className="px-3 py-3">Actividad (CNAE)</th>
                  <th scope="col" className="px-3 py-3">Convenio</th>
                  <th scope="col" className="px-5 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ve-line">
                {filtered.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-ve-soft/60">
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        className="cursor-pointer text-left"
                        aria-label={`Editar ${c.name}`}
                      >
                        <span className="block font-medium text-ve-ink hover:text-ve-accent-strong">{c.name}</span>
                        <span className="text-xs text-ve-muted">
                          {c.cif} · {plural(c.numEmployees, 'empleado', 'empleados')}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-4">{entityLabel(c.entityType)}</td>
                    <td className="px-3 py-4">{[c.provincia, c.comunidad].filter(Boolean).join(', ') || '—'}</td>
                    <td className="px-3 py-4">
                      <div className="flex flex-wrap gap-1">
                        {c.cnaeCodes.length === 0 && <span className="text-ve-muted">—</span>}
                        {c.cnaeCodes.map((code) => (
                          <span key={code} className="num rounded-md bg-ve-soft px-1.5 py-0.5 text-xs text-ve-body">
                            {code}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-4">{c.convenioColectivo ?? '—'}</td>
                    <td className="px-5 py-4">
                      {workloadError ? <span className="text-ve-muted">No disponible</span> : <WorkloadCell w={workloads[c.cif.toUpperCase()]} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {(adding || editing) && (
        <EClientForm
          client={editing}
          onClose={() => {
            setAdding(false)
            setEditing(null)
          }}
          onSaved={() => {
            setAdding(false)
            setEditing(null)
            void load()
          }}
        />
      )}
    </div>
  )
}
