'use client'

import { useState, useRef, useEffect } from 'react'

// ─── CSV parsing ─────────────────────────────────────────────────────────────

const CIF_RE = /^[A-Z]\d{7}[A-Z0-9]$/i

const COLUMN_ALIASES: Record<string, string> = {
  cif: 'cif', nif: 'cif', 'cif/nif': 'cif',
  nombre: 'name', name: 'name', 'razon social': 'name', 'razón social': 'name',
  cnae: 'cnae', cnaes: 'cnae',
  provincia: 'provincia',
  ccaa: 'comunidad', comunidad: 'comunidad',
  tipo: 'entityType', 'tipo de entidad': 'entityType',
  regimen: 'taxRegime', 'régimen': 'taxRegime', 'régimen fiscal': 'taxRegime',
  convenio: 'convenioColectivo', 'convenio colectivo': 'convenioColectivo',
  empleados: 'numEmployees',
}

function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === delim) { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((f) => f.trim())) rows.push(row)
      row = []
    } else field += ch
  }
  row.push(field)
  if (row.some((f) => f.trim())) rows.push(row)
  return rows
}

interface ImportRow {
  line: number
  cif: string
  name: string
  cnaeCodes: string[]
  provincia: string | null
  comunidad: string | null
  entityType: string | null
  taxRegime: string | null
  convenioColectivo: string | null
  numEmployees: number
  error: string | null
}

function toRows(table: string[][]): { rows: ImportRow[]; missing: string[] } {
  const header = table[0].map((h) => COLUMN_ALIASES[h.trim().toLowerCase()] ?? '')
  const missing = ['cif', 'name'].filter((k) => !header.includes(k))
  if (missing.length) return { rows: [], missing: missing.map((k) => (k === 'cif' ? 'CIF' : 'Nombre')) }

  const seen = new Set<string>()
  const rows = table.slice(1).map((cells, idx): ImportRow => {
    const get = (key: string) => {
      const i = header.indexOf(key)
      return i >= 0 ? (cells[i] ?? '').trim() : ''
    }
    const cif = get('cif').toUpperCase()
    const name = get('name')
    let error: string | null = null
    if (!CIF_RE.test(cif)) error = 'CIF no válido'
    else if (name.length < 2) error = 'Falta el nombre'
    else if (seen.has(cif)) error = 'CIF repetido en el archivo'
    if (!error) seen.add(cif)
    return {
      line: idx + 2,
      cif,
      name,
      cnaeCodes: get('cnae').split(/[,;\s|]+/).filter(Boolean),
      provincia: get('provincia') || null,
      comunidad: get('comunidad') || null,
      entityType: get('entityType') || null,
      taxRegime: get('taxRegime') || null,
      convenioColectivo: get('convenioColectivo') || null,
      numEmployees: parseInt(get('numEmployees')) || 0,
      error,
    }
  })
  return { rows, missing: [] }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ClientImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void
  onImported: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<ImportRow[] | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const valid = rows?.filter((r) => !r.error) ?? []
  const invalid = rows?.filter((r) => r.error) ?? []

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setRows(null)
    setFileName(file.name)
    const table = parseCsv(await file.text())
    if (table.length < 2) {
      setError('El archivo está vacío o solo tiene la fila de títulos.')
      return
    }
    const parsed = toRows(table)
    if (parsed.missing.length) {
      setError(`Falta la columna: ${parsed.missing.join(', ')}. Revise la primera fila del archivo.`)
      return
    }
    setRows(parsed.rows)
  }

  async function handleConfirm() {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/clients/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clients: valid.map(({ line: _line, error: _error, ...c }) => ({
            cif: c.cif,
            name: c.name,
            cnaeCodes: c.cnaeCodes,
            provincia: c.provincia,
            comunidad: c.comunidad,
            entityType: c.entityType,
            taxRegime: c.taxRegime,
            convenioColectivo: c.convenioColectivo,
            numEmployees: c.numEmployees,
          })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'No se pudo importar el archivo')
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClick={(e) => { if (e.target === dialogRef.current) onClose() }}
      onClose={onClose}
      className="fixed inset-0 z-50 m-0 h-full w-full max-h-full max-w-full bg-transparent p-0"
    >
      <div className="flex h-full w-full items-center justify-center p-4 bg-bg-dark/80 backdrop-blur-sm">
        <div
          className="w-full max-w-3xl overflow-hidden border-[3px] border-border-heavy bg-bg-primary shadow-[12px_12px_0_0_rgba(10,10,10,1)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-border-heavy bg-bg-elevated">
            <h2 className="font-serif text-2xl font-bold uppercase tracking-tight text-text-primary">
              Importar clientes desde CSV
            </h2>
            <button
              onClick={onClose}
              className="font-mono text-sm uppercase tracking-widest text-text-primary border border-border-heavy hover:bg-text-primary hover:text-bg-elevated transition-colors px-2 py-1"
              aria-label="Cerrar"
            >
              [X]
            </button>
          </div>

          <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {error && (
              <div className="p-3 font-mono text-xs font-bold text-accent-danger border border-accent-danger bg-accent-danger-bg uppercase">
                ERROR: {error}
              </div>
            )}

            {result ? (
              <div className="border border-border-heavy bg-bg-elevated p-6 text-center">
                <p className="font-serif text-2xl font-bold uppercase text-text-primary">
                  {result.created} {result.created === 1 ? 'cliente importado' : 'clientes importados'}
                </p>
                {result.skipped > 0 && (
                  <p className="mt-2 font-sans text-sm text-text-secondary">
                    {result.skipped} ya estaban en su cartera (mismo CIF) y se han omitido.
                  </p>
                )}
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="csv-file"
                    className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1"
                  >
                    Archivo CSV
                  </label>
                  <input
                    id="csv-file"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    className="w-full bg-bg-elevated border border-border-light p-2 font-mono text-sm text-text-primary cursor-pointer"
                  />
                  <p className="mt-2 font-sans text-xs text-text-secondary leading-relaxed">
                    La primera fila debe tener los títulos de columna. Obligatorias: <strong>CIF</strong> y{' '}
                    <strong>Nombre</strong>. Opcionales: CNAE (varios separados por coma), Provincia, CCAA, Tipo,
                    Régimen, Convenio, Empleados. Valen comas o punto y coma como separador.
                  </p>
                </div>

                {rows && (
                  <div>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                      {fileName} · {valid.length} listos para importar
                      {invalid.length > 0 && ` · ${invalid.length} con errores (se omitirán)`}
                    </p>
                    <div className="max-h-72 overflow-auto border border-border-heavy">
                      <table className="w-full text-left font-sans text-xs">
                        <thead className="sticky top-0 bg-bg-elevated font-mono text-[10px] uppercase tracking-widest text-text-secondary">
                          <tr>
                            <th className="p-2">Fila</th>
                            <th className="p-2">CIF</th>
                            <th className="p-2">Nombre</th>
                            <th className="p-2">CNAE</th>
                            <th className="p-2">Provincia</th>
                            <th className="p-2">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.slice(0, 200).map((r) => (
                            <tr key={r.line} className="border-t border-border-light">
                              <td className="p-2 font-mono">{r.line}</td>
                              <td className="p-2 font-mono">{r.cif}</td>
                              <td className="p-2">{r.name}</td>
                              <td className="p-2 font-mono">{r.cnaeCodes.join(', ')}</td>
                              <td className="p-2">{r.provincia ?? '—'}</td>
                              <td className={`p-2 font-bold ${r.error ? 'text-accent-danger' : 'text-text-primary'}`}>
                                {r.error ?? 'OK'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {rows.length > 200 && (
                      <p className="mt-2 font-sans text-xs text-text-secondary">
                        Se muestran las primeras 200 filas de {rows.length}.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-4 px-6 py-4 border-t-2 border-border-heavy bg-bg-elevated">
            {result ? (
              <button
                onClick={onImported}
                className="bg-text-primary text-bg-elevated font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
              >
                Ver mi cartera
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-mono text-xs uppercase tracking-widest font-bold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={saving || valid.length === 0}
                  className="bg-text-primary text-bg-elevated font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'IMPORTANDO...' : `IMPORTAR ${valid.length} CLIENTES`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
