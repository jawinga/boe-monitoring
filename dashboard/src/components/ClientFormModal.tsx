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
  const [cnaeInput, setCnaeInput] = useState(client?.cnaeCodes.join(', ') ?? '')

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

    const cnaeCodes = cnaeInput
      .split(/[,;\s]+/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0)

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
            <div>
              <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor="cnae">Códigos CNAE</label>
              <input
                id="cnae"
                type="text"
                value={cnaeInput}
                onChange={(e) => setCnaeInput(e.target.value)}
                placeholder="6200, 6900"
                className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-mono text-sm text-text-primary outline-none transition-colors"
              />
              <p className="mt-1 font-mono text-[9px] uppercase tracking-widest text-text-secondary">
                SEPARAR CON COMAS
              </p>
            </div>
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
              {saving ? 'PROCESANDO...' : isEdit ? 'ACTUALIZAR DATOS' : 'CREAR EXPEDIENTE'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
