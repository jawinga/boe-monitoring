'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ClientProfile } from '@/lib/queries'
import { Button } from './ui'

export const ENTITY_TYPES = [
  { value: 'SL', label: 'S.L.' },
  { value: 'SA', label: 'S.A.' },
  { value: 'autonomo', label: 'Autónomo' },
  { value: 'asociacion', label: 'Asociación' },
  { value: 'fundacion', label: 'Fundación' },
  { value: 'cooperativa', label: 'Cooperativa' },
]

const TAX_REGIMES = [
  { value: 'general', label: 'General' },
  { value: 'simplificado', label: 'Simplificado' },
  { value: 'modulos', label: 'Módulos' },
]

const COMUNIDADES = [
  'Andalucía', 'Aragón', 'Asturias', 'Baleares', 'Canarias', 'Cantabria',
  'Castilla-La Mancha', 'Castilla y León', 'Cataluña', 'Ceuta', 'Extremadura',
  'Galicia', 'La Rioja', 'Madrid', 'Melilla', 'Murcia', 'Navarra', 'País Vasco', 'Valencia',
]

const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

interface CnaeEntry {
  code: string
  label: string
  haystack: string
}

let cnaePromise: Promise<CnaeEntry[]> | null = null

// Official CNAE-2025 table shipped in /public; only 4-digit classes are kept.
function loadCnae(): Promise<CnaeEntry[]> {
  if (!cnaePromise) {
    cnaePromise = fetch('/cnae-nodes.xml')
      .then((r) => {
        if (!r.ok) throw new Error('cnae')
        return r.text()
      })
      .then((xml) => {
        const doc = new DOMParser().parseFromString(xml, 'text/html')
        const out: CnaeEntry[] = []
        doc.querySelectorAll('tr').forEach((tr) => {
          const cells = tr.querySelectorAll('td')
          if (cells.length < 5) return
          const clase = (cells[2].textContent ?? '').trim()
          const label = (cells[3].textContent ?? '').trim().replace(/\.$/, '')
          if (!/^\d{2}\.\d{2}$/.test(clase)) return
          const code = clase.replace('.', '')
          out.push({ code, label, haystack: fold(`${code} ${clase} ${label}`) })
        })
        return out
      })
    cnaePromise.catch(() => {
      cnaePromise = null
    })
  }
  return cnaePromise
}

function CnaeField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [entries, setEntries] = useState<CnaeEntry[]>([])
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    loadCnae().then(setEntries).catch(() => setFailed(true))
  }, [])

  const results = useMemo(() => {
    const q = fold(query.trim())
    if (!q) return []
    return entries.filter((e) => !value.includes(e.code) && e.haystack.includes(q)).slice(0, 6)
  }, [entries, query, value])

  const labelFor = (code: string) => entries.find((e) => e.code === code)?.label

  return (
    <div>
      <label htmlFor="e-cnae" className="mb-1.5 block text-sm font-medium text-ve-ink">
        Actividad (CNAE)
      </label>
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {value.map((c) => (
            <li
              key={c}
              className="inline-flex items-center gap-1.5 rounded-full bg-ve-accent-soft py-1 pl-3 pr-1.5 text-sm text-ve-accent-strong"
              title={labelFor(c)}
            >
              {c}
              {labelFor(c) ? ` · ${labelFor(c)!.slice(0, 28)}` : ''}
              <button
                type="button"
                aria-label={`Quitar ${c}`}
                onClick={() => onChange(value.filter((x) => x !== c))}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:bg-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id="e-cnae"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Escribe una actividad, por ejemplo «hostelería», o un código"
        className="w-full rounded-lg border border-ve-line px-3 py-2 text-sm"
        autoComplete="off"
      />
      {failed && (
        <p role="alert" className="mt-1.5 text-sm text-ve-danger">
          No se ha podido cargar la lista de actividades. Recarga la página para reintentar.
        </p>
      )}
      {query.trim() && !failed && entries.length > 0 && results.length === 0 && (
        <p className="mt-1.5 text-sm text-ve-muted">Ninguna actividad coincide con «{query.trim()}».</p>
      )}
      {results.length > 0 && (
        <ul className="mt-1.5 overflow-hidden rounded-lg border border-ve-line bg-white shadow-sm">
          {results.map((r) => (
            <li key={r.code}>
              <button
                type="button"
                onClick={() => {
                  onChange([...value, r.code])
                  setQuery('')
                }}
                className="flex w-full cursor-pointer gap-3 px-3 py-2 text-left text-sm hover:bg-ve-soft"
              >
                <span className="num font-medium text-ve-ink">{r.code}</span>
                <span className="text-ve-body">{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Field({
  label,
  children,
  className = '',
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-ve-ink">{label}</span>
      {children}
    </label>
  )
}

const INPUT = 'w-full rounded-lg border border-ve-line bg-white px-3 py-2 text-sm text-ve-ink'

export default function EClientForm({
  client,
  onClose,
  onSaved,
}: {
  client: ClientProfile | null
  onClose: () => void
  onSaved: () => void
}) {
  const isEdit = !!client
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [cif, setCif] = useState(client?.cif ?? '')
  const [name, setName] = useState(client?.name ?? '')
  const [entityType, setEntityType] = useState(client?.entityType ?? '')
  const [taxRegime, setTaxRegime] = useState(client?.taxRegime ?? '')
  const [provincia, setProvincia] = useState(client?.provincia ?? '')
  const [comunidad, setComunidad] = useState(client?.comunidad ?? '')
  const [convenio, setConvenio] = useState(client?.convenioColectivo ?? '')
  const [employees, setEmployees] = useState(client?.numEmployees ?? 0)
  const [cnae, setCnae] = useState<string[]>(client?.cnaeCodes ?? [])

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/clients', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEdit ? { id: client!.id } : {}),
          cif: cif.trim().toUpperCase(),
          name: name.trim(),
          entityType: entityType || null,
          taxRegime: taxRegime || null,
          provincia: provincia.trim() || null,
          comunidad: comunidad || null,
          convenioColectivo: convenio.trim() || null,
          numEmployees: employees,
          cnaeCodes: cnae,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'No se ha podido guardar el cliente')
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido guardar el cliente')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!client) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/clients?id=${client.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('No se ha podido eliminar el cliente')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido eliminar el cliente')
      setConfirmDelete(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      className="fixed inset-0 z-50 m-0 h-full max-h-full w-full max-w-full bg-transparent p-0"
    >
      <div className="flex h-full w-full items-center justify-center bg-ve-ink/30 p-4">
        <div
          className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-ve-line px-6 py-4">
            <h2 className="text-xl">{isEdit ? 'Editar cliente' : 'Añadir cliente'}</h2>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium text-ve-muted hover:bg-ve-soft hover:text-ve-ink"
            >
              Cerrar
            </button>
          </div>

          <form onSubmit={submit} className="max-h-[70vh] space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <p role="alert" className="rounded-lg bg-ve-danger-soft px-3 py-2.5 text-sm text-ve-danger">
                {error}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="CIF">
                <input value={cif} onChange={(e) => setCif(e.target.value)} required className={INPUT} placeholder="B12345678" />
              </Field>
              <Field label="Nombre" className="sm:col-span-2">
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} className={INPUT} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo de entidad">
                <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className={INPUT}>
                  <option value="">Sin indicar</option>
                  {ENTITY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Régimen fiscal">
                <select value={taxRegime} onChange={(e) => setTaxRegime(e.target.value)} className={INPUT}>
                  <option value="">Sin indicar</option>
                  {TAX_REGIMES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Provincia">
                <input value={provincia} onChange={(e) => setProvincia(e.target.value)} className={INPUT} />
              </Field>
              <Field label="Comunidad autónoma">
                <select value={comunidad} onChange={(e) => setComunidad(e.target.value)} className={INPUT}>
                  <option value="">Sin indicar</option>
                  {COMUNIDADES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Convenio colectivo">
                <input value={convenio} onChange={(e) => setConvenio(e.target.value)} className={INPUT} />
              </Field>
              <Field label="Empleados">
                <input
                  type="number"
                  min={0}
                  value={employees}
                  onChange={(e) => setEmployees(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className={INPUT}
                />
              </Field>
            </div>
            <CnaeField value={cnae} onChange={setCnae} />

            <div className="flex items-center justify-between gap-3 border-t border-ve-line pt-4">
              <div>
                {isEdit &&
                  (confirmDelete ? (
                    <span className="flex items-center gap-2 text-sm">
                      <span className="text-ve-danger">¿Eliminar este cliente y sus acciones?</span>
                      <Button variant="danger" disabled={saving} onClick={() => void remove()}>
                        Sí, eliminar
                      </Button>
                      <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                        No
                      </Button>
                    </span>
                  ) : (
                    <Button variant="ghost" className="text-ve-danger" onClick={() => setConfirmDelete(true)}>
                      Eliminar cliente
                    </Button>
                  ))}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Cancelar
                </Button>
                <Button variant="primary" type="submit" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar cliente'}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  )
}
