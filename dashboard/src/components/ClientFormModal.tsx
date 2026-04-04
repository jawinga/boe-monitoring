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
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ClientFormModal({ client, onClose, onSaved }: ClientFormModalProps) {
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

  const inputStyle: React.CSSProperties = {
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    padding: '8px 12px',
    fontSize: '14px',
    color: '#1a1a1a',
    width: '100%',
    outline: 'none',
    transition: 'border-color 200ms',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: '#6b7280',
    marginBottom: '4px',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  }

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      onClose={onClose}
      className="fixed inset-0 z-50 m-0 h-full w-full max-h-full max-w-full bg-transparent p-0"
      style={{ backgroundColor: 'transparent' }}
    >
      {/* Backdrop */}
      <div className="flex h-full w-full items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
        {/* Modal */}
        <div
          className="w-full max-w-lg overflow-hidden rounded-2xl shadow-xl"
          style={{ backgroundColor: '#ffffff' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid #e5e5e5' }}>
            <h2 className="text-lg font-bold" style={{ color: '#1a1a1a' }}>
              {isEdit ? 'Editar cliente' : 'Nuevo cliente'}
            </h2>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{ color: '#9ca3af' }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f5f5f4' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
              aria-label="Cerrar"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            {error && (
              <div className="rounded-lg px-4 py-3 text-sm font-medium" style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                {error}
              </div>
            )}

            {/* CIF + Name */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label style={labelStyle} htmlFor="cif">CIF / NIF</label>
                <input
                  id="cif"
                  type="text"
                  value={cif}
                  onChange={(e) => setCif(e.target.value)}
                  placeholder="B12345678"
                  required
                  maxLength={9}
                  style={inputStyle}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                />
              </div>
              <div className="col-span-2">
                <label style={labelStyle} htmlFor="name">Nombre</label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Empresa Ejemplo S.L."
                  required
                  style={inputStyle}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                />
              </div>
            </div>

            {/* Entity type + Tax regime */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label style={labelStyle} htmlFor="entityType">Tipo de entidad</label>
                <select
                  id="entityType"
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                >
                  <option value="">— Seleccionar —</option>
                  {ENTITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle} htmlFor="taxRegime">Régimen fiscal</label>
                <select
                  id="taxRegime"
                  value={taxRegime}
                  onChange={(e) => setTaxRegime(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                >
                  <option value="">— Seleccionar —</option>
                  {TAX_REGIMES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>

            {/* Provincia + CCAA */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label style={labelStyle} htmlFor="provincia">Provincia</label>
                <input
                  id="provincia"
                  type="text"
                  value={provincia}
                  onChange={(e) => setProvincia(e.target.value)}
                  placeholder="Madrid"
                  style={inputStyle}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="comunidad">Comunidad autónoma</label>
                <select
                  id="comunidad"
                  value={comunidad}
                  onChange={(e) => setComunidad(e.target.value)}
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                >
                  <option value="">— Seleccionar —</option>
                  {COMUNIDADES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Convenio + Employees */}
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2">
                <label style={labelStyle} htmlFor="convenio">Convenio colectivo</label>
                <input
                  id="convenio"
                  type="text"
                  value={convenioColectivo}
                  onChange={(e) => setConvenioColectivo(e.target.value)}
                  placeholder="Hostelería de Cataluña"
                  style={inputStyle}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="employees">Empleados</label>
                <input
                  id="employees"
                  type="number"
                  min={0}
                  value={numEmployees}
                  onChange={(e) => setNumEmployees(parseInt(e.target.value) || 0)}
                  style={inputStyle}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
                />
              </div>
            </div>

            {/* CNAE codes */}
            <div>
              <label style={labelStyle} htmlFor="cnae">Códigos CNAE</label>
              <input
                id="cnae"
                type="text"
                value={cnaeInput}
                onChange={(e) => setCnaeInput(e.target.value)}
                placeholder="6200, 6900, 8621 (separados por coma)"
                style={inputStyle}
                onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF' }}
                onBlur={(e) => { e.currentTarget.style.borderColor = '#d1d5db' }}
              />
              <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                Separa los códigos con comas
              </p>
            </div>
          </form>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4" style={{ borderTop: '1px solid #e5e5e5' }}>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer"
              style={{ color: '#6b7280', backgroundColor: '#f5f5f4' }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e5e5e5' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#f5f5f4' }}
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
              className="rounded-lg px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#1E40AF' }}
              onMouseEnter={(e) => { if (!saving) e.currentTarget.style.backgroundColor = '#1e3a8a' }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#1E40AF' }}
            >
              {saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear cliente'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
