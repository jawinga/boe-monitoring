'use client'

import { useState } from 'react'
import { Badge, Button, Dialog, Input } from '@/components/ui'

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
  const [rows, setRows] = useState<ImportRow[] | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null)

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
    <Dialog
      open
      onClose={onClose}
      wide
      title="Importar clientes desde CSV"
      description="Suba su cartera de una vez. Revisará los datos antes de importar."
      footer={
        result ? (
          <Button variant="primary" onClick={onImported}>
            Ver mi cartera
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleConfirm} loading={saving} disabled={valid.length === 0}>
              {saving ? 'Importando…' : `Importar ${valid.length} ${valid.length === 1 ? 'cliente' : 'clientes'}`}
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
        {error && (
          <div role="alert" className="rounded-md border border-accent bg-accent-wash p-3 text-sm font-semibold text-accent">
            <span aria-hidden="true">✖ </span>Error: {error}
          </div>
        )}

        {result ? (
          <div className="rounded-lg border border-rule bg-success-wash p-6 text-center text-success" role="status">
            <p className="m-0 font-serif text-2xl">
              <span aria-hidden="true">✔ </span>
              {result.created} {result.created === 1 ? 'cliente importado' : 'clientes importados'}
            </p>
            {result.skipped > 0 && (
              <p className="m-0 mt-2 text-sm">
                {result.skipped} ya estaban en su cartera (mismo CIF) y se han omitido.
              </p>
            )}
          </div>
        ) : (
          <>
            <Input
              id="csv-file"
              label="Archivo CSV"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleFile(e.target.files?.[0])}
              data-autofocus
              className="cursor-pointer py-2 file:mr-3 file:cursor-pointer file:rounded-sm file:border-0 file:bg-bg-sunken file:px-3 file:py-1 file:text-sm file:font-medium file:text-ink"
              hint={
                <>
                  La primera fila debe tener los títulos de columna. Obligatorias: <strong>CIF</strong> y{' '}
                  <strong>Nombre</strong>. Opcionales: CNAE (varios separados por coma), Provincia, CCAA, Tipo,
                  Régimen, Convenio, Empleados. Valen comas o punto y coma como separador.
                </>
              }
            />

            {rows && (
              <div>
                <p className="m-0 mb-2 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  <span className="font-mono text-xs">{fileName}</span>
                  <Badge tone="success">✔ {valid.length} listos para importar</Badge>
                  {invalid.length > 0 && <Badge tone="warning">{invalid.length} con errores (se omitirán)</Badge>}
                </p>
                <div className="max-h-72 overflow-auto rounded-md border border-rule bg-surface">
                  <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
                    <caption className="sr-only">Vista previa de las filas del archivo</caption>
                    <thead className="sticky top-0 bg-bg-sunken text-ink-2">
                      <tr>
                        {['Fila', 'CIF', 'Nombre', 'CNAE', 'Provincia', 'Estado'].map((h) => (
                          <th key={h} scope="col" className="p-2 font-mono text-xs font-semibold tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 200).map((r) => (
                        <tr key={r.line} className="border-t border-rule">
                          <td className="p-2 font-mono text-xs">{r.line}</td>
                          <td className="p-2 font-mono text-xs">{r.cif}</td>
                          <td className="p-2">{r.name}</td>
                          <td className="p-2 font-mono text-xs">{r.cnaeCodes.join(', ')}</td>
                          <td className="p-2">{r.provincia ?? '—'}</td>
                          <td className={`p-2 font-semibold ${r.error ? 'text-accent' : 'text-success'}`}>
                            {r.error ? `✖ ${r.error}` : '✔ OK'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {rows.length > 200 && (
                  <p className="m-0 mt-2 text-xs text-muted">
                    Se muestran las primeras 200 filas de {rows.length}.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
