import { normalizeCnae } from './cnae'

export interface ImportRow {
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
  errors: string[]
}

const CIF_RE = /^[A-Z]\d{7}[A-Z0-9]$/i
const NIF_RE = /^\d{8}[A-Z]$/i

export const SAMPLE_CSV =
  'cif;nombre;cnae;provincia;comunidad;tipo_entidad;regimen_fiscal;convenio;empleados\n' +
  'B12345678;Talleres García S.L.;4520;Madrid;Madrid;SL;general;Metal;12\n' +
  'B87654321;Restaurante El Patio S.L.;5611|5630;Barcelona;Cataluña;SL;general;Hostelería de Cataluña;8\n'

/** Minimal RFC-4180 parser with automatic , or ; delimiter. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === delimiter) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

const HEADERS: Record<string, string[]> = {
  cif: ['cif', 'nif', 'cif/nif'],
  name: ['nombre', 'razon social', 'name', 'cliente'],
  cnae: ['cnae', 'cnae_codes', 'actividad'],
  provincia: ['provincia'],
  comunidad: ['comunidad', 'ccaa', 'comunidad autonoma'],
  entityType: ['tipo_entidad', 'tipo de entidad', 'entidad', 'tipo'],
  taxRegime: ['regimen_fiscal', 'regimen fiscal', 'regimen'],
  convenio: ['convenio', 'convenio colectivo'],
  employees: ['empleados', 'num_empleados', 'plantilla'],
}

export function rowsToClients(rows: string[][]): { clients: ImportRow[]; missingColumns: string[] } {
  if (rows.length === 0) return { clients: [], missingColumns: ['cif', 'nombre'] }
  const header = rows[0].map(fold)
  const idx: Record<string, number> = {}
  for (const [key, names] of Object.entries(HEADERS)) {
    idx[key] = header.findIndex((h) => names.includes(h))
  }
  const missingColumns = ['cif', 'name'].filter((k) => idx[k] < 0).map((k) => (k === 'name' ? 'nombre' : k))
  if (missingColumns.length) return { clients: [], missingColumns }

  const get = (r: string[], k: string) => (idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '')
  const clients = rows.slice(1).map((r, n): ImportRow => {
    const errors: string[] = []
    const cif = get(r, 'cif').toUpperCase()
    const name = get(r, 'name')
    if (!CIF_RE.test(cif) && !NIF_RE.test(cif)) errors.push('CIF/NIF no válido')
    if (name.length < 2) errors.push('Falta el nombre')
    const cnaeCodes: string[] = []
    for (const raw of get(r, 'cnae').split(/[|,/ ]+/).filter(Boolean)) {
      const code = normalizeCnae(raw)
      if (code) cnaeCodes.push(code)
      else errors.push(`CNAE no válido: ${raw}`)
    }
    const employees = parseInt(get(r, 'employees'), 10)
    return {
      line: n + 2,
      cif,
      name,
      cnaeCodes,
      provincia: get(r, 'provincia') || null,
      comunidad: get(r, 'comunidad') || null,
      entityType: get(r, 'entityType') || null,
      taxRegime: get(r, 'taxRegime') || null,
      convenioColectivo: get(r, 'convenio') || null,
      numEmployees: Number.isFinite(employees) && employees > 0 ? employees : 0,
      errors,
    }
  })
  return { clients, missingColumns: [] }
}
