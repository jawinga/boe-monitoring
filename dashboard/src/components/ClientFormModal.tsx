'use client'

import { useState, useRef, useEffect } from 'react'
import type { ClientProfile } from '@/lib/queries'

// ─── Options ─────────────────────────────────────────────────────────────────

const ENTITY_TYPES = [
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
  'Andalucía', 'Aragón', 'Asturias', 'Baleares', 'Canarias',
  'Cantabria', 'Castilla-La Mancha', 'Castilla y León', 'Cataluña',
  'Ceuta', 'Extremadura', 'Galicia', 'La Rioja', 'Madrid',
  'Melilla', 'Murcia', 'Navarra', 'País Vasco', 'Valencia',
]

// ─── Types ───────────────────────────────────────────────────────────────────

interface ClientFormModalProps {
  client?: ClientProfile | null
  onClose: () => void
  onSaved: () => void
  onDelete?: () => void
}

// ─── CNAE picker ─────────────────────────────────────────────────────────────

interface CnaeEntry {
  code: string // undotted, as stored on the client ("5611")
  label: string
  haystack: string // folded code + label for matching
}

const fold = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

let cnaePromise: Promise<CnaeEntry[]> | null = null

// Loads the official CNAE-2025 table (same XML the Python cnae_lookup parses)
// and keeps only 4-digit clases, the level clients are matched on.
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

function CnaePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [entries, setEntries] = useState<CnaeEntry[]>([])
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    loadCnae().then(setEntries).catch(() => setFailed(true))
  }, [])

  const labels = new Map(entries.map((e) => [e.code, e.label]))

  const results = (() => {
    const terms = fold(query).split(/\s+/).filter(Boolean)
    if (terms.length === 0) return []
    return entries
      .filter((e) => !value.includes(e.code) && terms.every((t) => e.haystack.includes(t)))
      .slice(0, 8)
  })()

  function add(code: string) {
    onChange([...value, code])
    setQuery('')
  }

  function remove(code: string) {
    onChange(value.filter((c) => c !== code))
  }

  // Free-typed codes must exist in the official table
  const typed = query.replace('.', '').trim()
  const invalidTyped = /^\d{4}$/.test(typed) && entries.length > 0 && !labels.has(typed)

  return (
    <div className="relative">
      <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="cnae">
        Actividad (CNAE)
      </label>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2 mb-2">
          {value.map((code) => {
            const label = labels.get(code)
            const unknown = entries.length > 0 && !label
            return (
              <li
                key={code}
                title={label ?? (unknown ? 'Código no incluido en CNAE-2025' : undefined)}
                className={`flex items-center gap-2 border px-2 py-1 font-mono text-[11px] ${
                  unknown
                    ? 'border-accent-warning bg-accent-warning-bg text-accent-warning'
                    : 'border-border-heavy bg-bg-elevated text-text-primary'
                }`}
              >
                <span className="font-bold">{code}</span>
                {label && <span className="font-sans max-w-[16rem] truncate">{label}</span>}
                {unknown && <span className="uppercase tracking-widest text-[9px]">Revisar</span>}
                <button
                  type="button"
                  onClick={() => remove(code)}
                  aria-label={`Quitar ${code}`}
                  className="hover:text-accent-danger transition-colors cursor-pointer"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <input
        id="cnae"
        type="text"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="cnae-results"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault() // never submit the form from the picker
            if (results.length > 0) add(results[0].code)
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setOpen(false)
          }
        }}
        placeholder="Busca por actividad: hostelería, software, comercio…"
        disabled={failed}
        className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors"
      />

      {open && results.length > 0 && (
        <ul
          id="cnae-results"
          role="listbox"
          className="absolute left-0 right-0 z-10 mt-1 max-h-56 overflow-y-auto border-2 border-border-heavy bg-bg-elevated"
        >
          {results.map((e) => (
            <li key={e.code} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => add(e.code)}
                className="flex w-full items-baseline gap-3 px-3 py-2 text-left hover:bg-bg-secondary transition-colors cursor-pointer"
              >
                <span className="font-mono text-xs font-bold text-text-primary">{e.code}</span>
                <span className="font-sans text-sm text-text-primary">{e.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && query.trim() && results.length === 0 && entries.length > 0 && (
        <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-text-secondary">
          Sin resultados. Prueba con otra palabra.
        </p>
      )}
      {invalidTyped && (
        <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-accent-danger">
          El código {typed} no existe en CNAE-2025.
        </p>
      )}
      {failed && (
        <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-accent-danger">
          No se pudo cargar el listado CNAE.
        </p>
      )}
      {!failed && !invalidTyped && (
        <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-text-secondary">
          Escribe la actividad o el código y selecciona de la lista
        </p>
      )}
    </div>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ClientFormModal({ client, onClose, onSaved, onDelete }: ClientFormModalProps) {
  const isEdit = !!client
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form state
  const [cif, setCif] = useState(client?.cif ?? '')
  const [name, setName] = useState(client?.name ?? '')
  const [entityType, setEntityType] = useState(client?.entityType ?? '')
  const [taxRegime, setTaxRegime] = useState(client?.taxRegime ?? '')
  const [provincia, setProvincia] = useState(client?.provincia ?? '')
  const [comunidad, setComunidad] = useState(client?.comunidad ?? '')
  const [convenioColectivo, setConvenioColectivo] = useState(client?.convenioColectivo ?? '')
  const [numEmployees, setNumEmployees] = useState(client?.numEmployees ?? 0)
  const [cnaeCodes, setCnaeCodes] = useState<string[]>(client?.cnaeCodes ?? [])

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  function handleBackdropClick(e: React.MouseEvent<HTMLDialogElement>) {
    if (e.target === dialogRef.current) onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)

    const body = {
      ...(isEdit ? { id: client!.id } : {}),
      cif: cif.trim().toUpperCase(),
      name: name.trim(),
      entityType: entityType || null,
      taxRegime: taxRegime || null,
      provincia: provincia.trim() || null,
      comunidad: comunidad || null,
      convenioColectivo: convenioColectivo.trim() || null,
      numEmployees,
      cnaeCodes,
    }

    try {
      const res = await fetch('/api/clients', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al guardar el cliente')
      }

      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      onClose={onClose}
      className="fixed inset-0 z-50 m-0 h-full w-full max-h-full max-w-full bg-transparent p-0"
    >
      {/* Backdrop */}
      <div className="flex h-full w-full items-center justify-center p-4 bg-bg-dark/80 backdrop-blur-sm">
        {/* Modal */}
        <div
          className="w-full max-w-lg overflow-hidden border-[3px] border-border-heavy bg-bg-primary shadow-[12px_12px_0_0_rgba(10,10,10,1)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-border-heavy bg-bg-elevated">
            <h2 className="font-serif text-2xl font-bold uppercase tracking-tight text-text-primary">
              {isEdit ? 'Editar Cliente' : 'Nuevo Cliente'}
            </h2>
            <button
              onClick={onClose}
              className="font-mono text-sm uppercase tracking-widest text-text-primary border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors px-2 py-1"
              aria-label="Cerrar"
            >
              [X]
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {error && (
              <div className="p-3 font-mono text-xs font-bold text-accent-danger border border-accent-danger bg-accent-danger-bg uppercase">
                ERROR: {error}
              </div>
            )}

            {/* CIF + Name */}
            <div className="grid grid-cols-3 gap-5">
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="cif">CIF / NIF</label>
                <input
                  id="cif"
                  type="text"
                  value={cif}
                  onChange={(e) => setCif(e.target.value)}
                  placeholder="B12345678"
                  required
                  maxLength={9}
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-mono text-sm text-text-primary outline-none transition-colors"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="name">Nombre</label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sindicada Co."
                  required
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors"
                />
              </div>
            </div>

            {/* Entity type + Tax regime */}
            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="entityType">Tipo de entidad</label>
                <select
                  id="entityType"
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors cursor-pointer"
                >
                  <option value="">— SELECCIONAR —</option>
                  {ENTITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="taxRegime">Régimen fiscal</label>
                <select
                  id="taxRegime"
                  value={taxRegime}
                  onChange={(e) => setTaxRegime(e.target.value)}
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors cursor-pointer"
                >
                  <option value="">— SELECCIONAR —</option>
                  {TAX_REGIMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>

            {/* Provincia + CCAA */}
            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="provincia">Provincia</label>
                <input
                  id="provincia"
                  type="text"
                  value={provincia}
                  onChange={(e) => setProvincia(e.target.value)}
                  placeholder="Madrid"
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="comunidad">CCAA</label>
                <select
                  id="comunidad"
                  value={comunidad}
                  onChange={(e) => setComunidad(e.target.value)}
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors cursor-pointer"
                >
                  <option value="">— SELECCIONAR —</option>
                  {COMUNIDADES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Convenio + Employees */}
            <div className="grid grid-cols-3 gap-5">
              <div className="col-span-2">
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="convenio">Convenio colectivo</label>
                <input
                  id="convenio"
                  type="text"
                  value={convenioColectivo}
                  onChange={(e) => setConvenioColectivo(e.target.value)}
                  placeholder="Comercio del Metal"
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="employees">Empleados</label>
                <input
                  id="employees"
                  type="number"
                  min={0}
                  value={numEmployees}
                  onChange={(e) => setNumEmployees(parseInt(e.target.value) || 0)}
                  className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm text-text-primary outline-none transition-colors"
                />
              </div>
            </div>

            {/* CNAE codes */}
            <CnaePicker value={cnaeCodes} onChange={setCnaeCodes} />
          </form>

          {/* Footer */}
          <div className="flex items-center justify-end gap-4 px-6 py-4 border-t-2 border-border-heavy bg-bg-elevated">
            {isEdit && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="mr-auto font-mono text-xs uppercase tracking-widest font-bold text-accent-danger hover:underline transition-colors cursor-pointer"
              >
                Eliminar cliente
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="font-mono text-xs uppercase tracking-widest font-bold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              onClick={(e) => {
                e.preventDefault()
                const form = dialogRef.current?.querySelector('form')
                form?.requestSubmit()
              }}
              className="bg-text-primary text-bg-elevated font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'PROCESANDO...' : isEdit ? 'ACTUALIZAR DATOS' : 'Guardar cliente'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
