import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { importClients, type ClientInput } from '@/lib/queries'
import { badRequest } from '@/lib/validate'

const CIF_RE = /^[A-Z]\d{7}[A-Z0-9]$/i
const MAX_ROWS = 1000

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const rows: unknown = body && typeof body === 'object' ? (body as { clients?: unknown }).clients : null
  if (!Array.isArray(rows) || rows.length === 0) {
    return badRequest('No hay clientes que importar.')
  }
  if (rows.length > MAX_ROWS) {
    return badRequest(`Máximo ${MAX_ROWS} clientes por importación.`)
  }

  const inputs: ClientInput[] = []
  for (const r of rows) {
    if (!r || typeof r !== 'object') return badRequest('Fila inválida en el archivo.')
    const b = r as Record<string, unknown>
    const cif = (str(b.cif) ?? '').toUpperCase()
    const name = str(b.name) ?? ''
    if (!CIF_RE.test(cif) || name.length < 2) {
      return badRequest('Hay filas con CIF o nombre inválidos.')
    }
    inputs.push({
      cif,
      name,
      cnaeCodes: Array.isArray(b.cnaeCodes)
        ? b.cnaeCodes.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).map((c) => c.trim())
        : [],
      taxRegime: str(b.taxRegime),
      entityType: str(b.entityType),
      provincia: str(b.provincia),
      comunidad: str(b.comunidad),
      convenioColectivo: str(b.convenioColectivo),
      numEmployees: typeof b.numEmployees === 'number' && b.numEmployees >= 0 ? Math.floor(b.numEmployees) : 0,
    })
  }

  const result = await importClients(user.gestoriaId, inputs)
  if (!result) {
    return NextResponse.json({ error: 'Error al importar los clientes' }, { status: 500 })
  }
  return NextResponse.json(result, { status: 201 })
}
