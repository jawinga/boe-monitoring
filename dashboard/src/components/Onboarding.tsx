'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, Card, LinkButton } from '@/components/ui'
import { PriorityTag } from './TeamActions'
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
  const stepTitle = 'm-0 text-base font-semibold text-ink'
  const stepTitleStyle = { fontFamily: 'var(--ds-font-sans)', fontWeight: 600, fontSize: 'var(--ds-text-base)' } as const

  return (
    <Card
      kicker="Primeros pasos · 3 min"
      title="Tu primer briefing matinal"
      headingLevel={2}
      className="mb-8"
      aria-label="Primeros pasos"
    >
      <ol className="m-0 flex list-none flex-col gap-8 p-0">
        <li>
          <h3 className={stepTitle} style={stepTitleStyle}>1. Importa tus clientes{done && ` · ${imported} importados ✔`}</h3>
          <p className="mb-3 mt-1 text-sm text-ink-2">
            Sube un CSV (columnas: cif, nombre, cnae, tipo_entidad, regimen, provincia, comunidad, convenio, empleados) o carga una cartera de ejemplo.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="Archivo CSV de clientes"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <Button variant="primary" loading={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Importando...' : 'Subir CSV'}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => importRows(SAMPLE_CLIENTS)}>
              Usar datos de ejemplo
            </Button>
            <LinkButton variant="ghost" href="/clients">Añadir manualmente</LinkButton>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-accent">{error}</p>
          )}
        </li>

        <li>
          <h3 className={stepTitle} style={stepTitleStyle}>2. Así se ve un briefing con tu cartera</h3>
          <p className="mb-3 mt-1 text-sm text-ink-2">Ejemplo con datos ficticios.</p>
          <ul className="m-0 list-none rounded-lg border border-rule bg-bg p-0">
            {CLIENT_MATCHES.slice(0, 3).map((m) => (
              <li key={m.id} className="flex flex-col gap-1 border-t border-rule p-3 first:border-t-0">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityTag priority={m.priority} />
                  <span className="font-medium text-ink">{m.clientName}</span>
                </div>
                <p className="m-0 font-mono text-xs text-muted">{m.regulatoryTitle}</p>
                <p className="m-0 text-sm text-ink">{m.requiredAction}</p>
              </li>
            ))}
          </ul>
        </li>

        <li>
          <h3 className={stepTitle} style={stepTitleStyle}>3. Tu primer digest real del BOE</h3>
          <p className="mt-1 text-sm text-ink-2">
            {done
              ? 'Cartera lista. La próxima ingesta diaria (~7:45) cruzará el BOE con tus clientes; mientras tanto, revisa la normativa publicada.'
              : 'Cuando importes tus clientes, la próxima ingesta diaria (~7:45) cruzará el BOE con tu cartera.'}{' '}
            <Link href="/regulatory" className="font-medium text-ink underline underline-offset-4">
              Ver normativa reciente
            </Link>
          </p>
        </li>
      </ol>
    </Card>
  )
}
