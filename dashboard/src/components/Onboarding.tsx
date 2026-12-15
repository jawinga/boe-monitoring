'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import PriorityBadge from './PriorityBadge'
import { CLIENT_MATCHES } from '@/lib/mock-data'

const SAMPLE_CLIENTS = [
  { cif: 'B12345678', name: 'Talleres García S.L.', cnaeCodes: ['4520'], entityType: 'SL', taxRegime: 'general', provincia: 'Madrid', comunidad: 'Madrid', numEmployees: 8 },
  { cif: 'B87654321', name: 'Restaurante El Patio S.L.', cnaeCodes: ['5610'], entityType: 'SL', taxRegime: 'general', provincia: 'Barcelona', comunidad: 'Cataluña', numEmployees: 14 },
  { cif: 'B11223344', name: 'Clínica Dental Sol S.L.', cnaeCodes: ['8623'], entityType: 'SL', taxRegime: 'general', provincia: 'Sevilla', comunidad: 'Andalucía', numEmployees: 5 },
  { cif: 'B55667788', name: 'Construcciones Norte S.A.', cnaeCodes: ['4120'], entityType: 'SA', taxRegime: 'general', provincia: 'Bizkaia', comunidad: 'País Vasco', numEmployees: 40 },
  { cif: 'B99887766', name: 'Ana Pérez Consultoría', cnaeCodes: ['7022'], entityType: 'autonomo', taxRegime: 'simplificado', provincia: 'Valencia', comunidad: 'Comunidad Valenciana', numEmployees: 0 },
]

interface ClientRow {
  cif: string
  name: string
  cnaeCodes: string[]
  entityType?: string
  taxRegime?: string
  provincia?: string
  comunidad?: string
  convenioColectivo?: string
  numEmployees?: number
}

/** Header: cif,nombre,cnae,tipo_entidad,regimen,provincia,comunidad,convenio,empleados (cnae separated by ';') */
function parseCsv(text: string): ClientRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const sep = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ','
  const header = lines[0].split(sep).map((h) => h.trim().toLowerCase())
  const col = (cells: string[], ...names: string[]) => {
    for (const n of names) {
      const i = header.indexOf(n)
      if (i >= 0 && cells[i]?.trim()) return cells[i].trim()
    }
    return undefined
  }
  return lines.slice(1).flatMap((line) => {
    const cells = line.split(sep).map((c) => c.replace(/^"|"$/g, ''))
    const cif = col(cells, 'cif')
    const name = col(cells, 'nombre', 'name')
    if (!cif || !name) return []
    return [{
      cif,
      name,
      cnaeCodes: (col(cells, 'cnae') ?? '').split(/[|/ ]+/).filter(Boolean),
      entityType: col(cells, 'tipo_entidad', 'entity_type'),
      taxRegime: col(cells, 'regimen', 'tax_regime'),
      provincia: col(cells, 'provincia'),
      comunidad: col(cells, 'comunidad'),
      convenioColectivo: col(cells, 'convenio'),
      numEmployees: Number(col(cells, 'empleados', 'employees') ?? 0) || 0,
    }]
  })
}

export default function Onboarding() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [imported, setImported] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function importRows(rows: ClientRow[]) {
    setBusy(true)
    setError(null)
    let ok = 0
    for (const row of rows) {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row),
      }).catch(() => null)
      if (res?.ok) ok++
    }
    setBusy(false)
    if (ok === 0) {
      setError('No se pudo importar ningún cliente. Revisa que el CSV tenga las columnas cif y nombre.')
      return
    }
    setImported(ok)
    router.refresh()
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    const rows = parseCsv(await file.text())
    if (rows.length === 0) {
      setError('El CSV está vacío o no tiene las columnas cif y nombre.')
      return
    }
    await importRows(rows)
  }

  const done = imported !== null
  const stepTitle = 'font-sans text-xs uppercase tracking-widest font-bold text-text-primary'

  return (
    <section className="mb-12 border-2 border-border-heavy bg-bg-elevated p-6" aria-labelledby="onboarding-title">
      <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-2">Primeros pasos · 3 min</p>
      <h2 id="onboarding-title" className="font-serif text-3xl font-bold uppercase text-text-primary mb-6">
        Tu primer briefing matinal
      </h2>

      <ol className="flex flex-col gap-8">
        <li>
          <h3 className={stepTitle}>1. Importa tus clientes {done && `· ${imported} importados ✓`}</h3>
          <p className="mt-2 mb-3 font-sans text-sm text-text-secondary">
            Sube un CSV (columnas: cif, nombre, cnae, tipo_entidad, regimen, provincia, comunidad, convenio, empleados) o carga una cartera de ejemplo.
          </p>
          <div className="flex flex-wrap gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="font-mono text-xs uppercase font-bold bg-text-primary text-bg-elevated px-4 py-2 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Importando...' : 'Subir CSV'}
            </button>
            <button
              onClick={() => importRows(SAMPLE_CLIENTS)}
              disabled={busy}
              className="font-mono text-xs uppercase font-bold border border-border-heavy px-4 py-2 text-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer disabled:opacity-50"
            >
              Usar datos de ejemplo
            </button>
            <Link
              href="/clients"
              className="font-mono text-xs uppercase font-bold text-text-secondary px-2 py-2 hover:text-text-primary"
            >
              Añadir manualmente
            </Link>
          </div>
          {error && (
            <p role="alert" className="mt-3 font-mono text-xs text-accent-danger">{error}</p>
          )}
        </li>

        <li>
          <h3 className={stepTitle}>2. Así se ve un briefing con tu cartera</h3>
          <p className="mt-2 mb-3 font-sans text-sm text-text-secondary">Ejemplo con datos ficticios.</p>
          <ul className="border border-border-light divide-y divide-border-light bg-bg-primary">
            {CLIENT_MATCHES.slice(0, 3).map((m) => (
              <li key={m.id} className="p-3 flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={m.priority} />
                  <span className="font-serif font-bold text-text-primary">{m.clientName}</span>
                </div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary">{m.regulatoryTitle}</p>
                <p className="font-sans text-sm text-text-primary">{m.requiredAction}</p>
              </li>
            ))}
          </ul>
        </li>

        <li>
          <h3 className={stepTitle}>3. Tu primer digest real del BOE</h3>
          <p className="mt-2 font-sans text-sm text-text-secondary">
            {done
              ? 'Cartera lista. La próxima ingesta diaria (~7:45) cruzará el BOE con tus clientes; mientras tanto, revisa la normativa publicada.'
              : 'Cuando importes tus clientes, la próxima ingesta diaria (~7:45) cruzará el BOE con tu cartera.'}{' '}
            <Link href="/regulatory" className="font-bold text-text-primary border-b border-text-primary">
              Ver normativa reciente
            </Link>
          </p>
        </li>
      </ol>
    </section>
  )
}
