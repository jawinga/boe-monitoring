'use client'

import { useState, useEffect } from 'react'
import type { ClientProfile } from '@/lib/queries'
import { TAMANOS_PYME, TAMANO_LABELS, type TamanoPyme } from '@/lib/ayudas'
import { Button, Dialog, Input, Radio, Select } from '@/components/ui'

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
  /** clients.metadata key to scroll to / focus when opened from an aid checklist */
  focusField?: string | null
}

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
  const listOpen = open && results.length > 0
  const noResults = open && query.trim() !== '' && results.length === 0 && entries.length > 0

  const error = invalidTyped
    ? `El código ${typed} no existe en CNAE-2025.`
    : failed
      ? 'No se pudo cargar el listado CNAE.'
      : undefined
  const hint = noResults
    ? 'Sin resultados. Prueba con otra palabra.'
    : listOpen
      ? undefined
      : 'Escribe la actividad o el código y selecciona de la lista'

  return (
    <div className="flex flex-col gap-2">
      <Input
        id="cnae"
        label="Actividad (CNAE)"
        type="text"
        role="combobox"
        aria-expanded={listOpen}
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
        error={error}
        hint={hint}
      />

      {listOpen && (
        <ul
          id="cnae-results"
          role="listbox"
          aria-label="Actividades encontradas"
          className="m-0 max-h-56 list-none overflow-y-auto rounded-md border border-control bg-surface p-0 shadow-soft"
        >
          {results.map((e) => (
            <li key={e.code} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => add(e.code)}
                className="flex min-h-11 w-full cursor-pointer items-baseline gap-3 px-3 py-2 text-left hover:bg-bg-sunken"
              >
                <span className="font-mono text-xs font-semibold text-ink">{e.code}</span>
                <span className="text-sm text-ink">{e.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Actividades seleccionadas">
          {value.map((code) => {
            const label = labels.get(code)
            const unknown = entries.length > 0 && !label
            return (
              <li
                key={code}
                title={label ?? (unknown ? 'Código no incluido en CNAE-2025' : undefined)}
                className={`inline-flex max-w-full items-center gap-2 rounded-md border py-1 pl-2 pr-1 text-sm ${
                  unknown
                    ? 'border-warning bg-warning-wash text-warning'
                    : 'border-rule-strong bg-bg text-ink'
                }`}
              >
                <span className="font-mono text-xs font-semibold">{code}</span>
                {label && <span className="max-w-[16rem] truncate">{label}</span>}
                {unknown && <span className="font-mono text-xs">Revisar</span>}
                <button
                  type="button"
                  onClick={() => remove(code)}
                  aria-label={`Quitar ${code}`}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-ink-2 hover:bg-bg-sunken hover:text-ink max-sm:h-11 max-sm:w-11"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ClientFormModal({ client, onClose, onSaved, onDelete, focusField }: ClientFormModalProps) {
  const isEdit = !!client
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

  // Ayudas facts (stored in clients.metadata)
  const [facturacion, setFacturacion] = useState(client?.ayudas?.facturacionAnual?.toString() ?? '')
  const [fechaConstitucion, setFechaConstitucion] = useState(client?.ayudas?.fechaConstitucion ?? '')
  const [tamano, setTamano] = useState<TamanoPyme | ''>(client?.ayudas?.tamanoPyme ?? '')
  const [deMinimis, setDeMinimis] = useState(client?.ayudas?.deMinimisUsadoEur?.toString() ?? '')
  const [aeat, setAeat] = useState<'' | 'si' | 'no'>(
    client?.ayudas?.alCorrienteAeatSs === true ? 'si' : client?.ayudas?.alCorrienteAeatSs === false ? 'no' : '',
  )

  // Deep link (?edit=<id>&field=<key>): the Dialog has already focused its first
  // control by the time this runs, so move focus to the requested field.
  useEffect(() => {
    if (!focusField) return
    const el = document.getElementById(`ayuda-${focusField}`)
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }, [focusField])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)

    const toNum = (v: string): number | null => {
      const n = parseFloat(v.replace(',', '.'))
      return Number.isFinite(n) && n >= 0 ? n : null
    }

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
      ayudas: {
        facturacionAnual: toNum(facturacion),
        fechaConstitucion: fechaConstitucion || null,
        tamanoPyme: tamano || null,
        deMinimisUsadoEur: toNum(deMinimis),
        alCorrienteAeatSs: aeat === 'si' ? true : aeat === 'no' ? false : null,
      },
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

  const fieldGrid = 'grid grid-cols-1 gap-4 sm:gap-5'

  return (
    <Dialog
      open
      onClose={onClose}
      wide
      title={isEdit ? 'Editar cliente' : 'Nuevo cliente'}
      description="Con estos datos avisamos de qué cambios del BOE afectan a este cliente."
      footer={
        <>
          {isEdit && onDelete && (
            <Button variant="danger" onClick={onDelete} className="mr-auto">
              Eliminar cliente
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="client-form" loading={saving}>
            {saving ? 'Guardando…' : isEdit ? 'Actualizar datos' : 'Guardar cliente'}
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {error && (
          <div role="alert" className="rounded-md border border-accent bg-accent-wash p-3 text-sm font-semibold text-accent">
            <span aria-hidden="true">✖ </span>Error: {error}
          </div>
        )}

        {/* CIF + Name */}
        <div className={`${fieldGrid} sm:grid-cols-3`}>
          <Input
            id="cif"
            label="CIF / NIF"
            type="text"
            value={cif}
            onChange={(e) => setCif(e.target.value)}
            placeholder="B12345678"
            required
            maxLength={9}
            hint="9 caracteres"
            autoComplete="off"
            data-autofocus
            className="font-mono"
          />
          <Input
            id="name"
            label="Nombre"
            wrapperClassName="sm:col-span-2"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sindicada Co."
            required
          />
        </div>

        {/* Entity type + Tax regime */}
        <div className={`${fieldGrid} sm:grid-cols-2`}>
          <Select id="entityType" label="Tipo de entidad" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            <option value="">Seleccionar</option>
            {ENTITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Select id="taxRegime" label="Régimen fiscal" value={taxRegime} onChange={(e) => setTaxRegime(e.target.value)}>
            <option value="">Seleccionar</option>
            {TAX_REGIMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
        </div>

        {/* Provincia + CCAA */}
        <div className={`${fieldGrid} sm:grid-cols-2`}>
          <Input id="provincia" label="Provincia" type="text" value={provincia} onChange={(e) => setProvincia(e.target.value)} placeholder="Madrid" />
          <Select id="comunidad" label="CCAA" value={comunidad} onChange={(e) => setComunidad(e.target.value)}>
            <option value="">Seleccionar</option>
            {COMUNIDADES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>

        {/* Convenio + Employees */}
        <div className={`${fieldGrid} sm:grid-cols-3`}>
          <Input
            id="convenio"
            label="Convenio colectivo"
            wrapperClassName="sm:col-span-2"
            type="text"
            value={convenioColectivo}
            onChange={(e) => setConvenioColectivo(e.target.value)}
            placeholder="Comercio del Metal"
          />
          <Input
            id="employees"
            label="Empleados"
            type="number"
            min={0}
            inputMode="numeric"
            value={numEmployees}
            onChange={(e) => setNumEmployees(parseInt(e.target.value) || 0)}
          />
        </div>

        {/* CNAE codes */}
        <CnaePicker value={cnaeCodes} onChange={setCnaeCodes} />

        {/* Datos para ayudas */}
        <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-lg border border-rule bg-bg p-4 sm:p-5">
          <legend className="px-1">
            <span className="text-base font-semibold text-ink">Datos para ayudas</span>{' '}
            <span className="font-normal text-muted">(opcionales)</span>
          </legend>
          <p className="m-0 -mt-1 text-sm text-ink-2">
            Lo usamos para comprobar requisitos de ayudas. Si algún dato no lo tienes a mano, déjalo en blanco: se puede completar más tarde.
          </p>
          <div className={`${fieldGrid} sm:grid-cols-2`}>
            <Input
              id="ayuda-facturacion_anual"
              label="Facturación anual (€)"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={facturacion}
              onChange={(e) => setFacturacion(e.target.value)}
              placeholder="1500000"
            />
            <Input
              id="ayuda-fecha_constitucion"
              label="Fecha de constitución"
              type="date"
              value={fechaConstitucion}
              onChange={(e) => setFechaConstitucion(e.target.value)}
            />
            <Select
              id="ayuda-tamano_pyme"
              label="Tamaño de empresa"
              value={tamano}
              onChange={(e) => setTamano(e.target.value as TamanoPyme | '')}
            >
              <option value="">No lo sé</option>
              {TAMANOS_PYME.map((t) => <option key={t} value={t}>{TAMANO_LABELS[t]}</option>)}
            </Select>
            <Input
              id="ayuda-de_minimis_usado_eur"
              label="De minimis usado en 3 años (€)"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={deMinimis}
              onChange={(e) => setDeMinimis(e.target.value)}
              placeholder="0"
            />
          </div>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-1 p-0 text-sm font-semibold text-ink">Al corriente con AEAT y Seguridad Social</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {([
                ['si', 'Sí'],
                ['no', 'No'],
                ['', 'No lo sé'],
              ] as const).map(([value, label]) => (
                <Radio
                  key={value || 'ns'}
                  // The checked radio carries the deep-link id so focus lands on the group's tab stop.
                  id={aeat === value ? 'ayuda-al_corriente_aeat_ss' : `ayuda-al_corriente_aeat_ss-${value || 'ns'}`}
                  name="al_corriente_aeat_ss"
                  value={value}
                  checked={aeat === value}
                  onChange={() => setAeat(value)}
                  label={label}
                />
              ))}
            </div>
          </fieldset>
        </fieldset>
      </form>
    </Dialog>
  )
}
