import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import {
  fetchClients,
  createClient,
  updateClient,
  deleteClient,
  type ClientInput,
} from '@/lib/queries'
import { isValidUUID, badRequest } from '@/lib/validate'
import { parseAyudasFacts } from '@/lib/ayudas'

export async function GET() {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const clients = await fetchClients(user.gestoriaId)
  return NextResponse.json(clients)
}

const CIF_RE = /^[A-Z]\d{7}[A-Z0-9]$/i

function validateClientInput(body: unknown): ClientInput | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>

  // Optional ayudas facts: absent = leave untouched, present but malformed = reject
  let ayudas: ClientInput['ayudas']
  if (b.ayudas !== undefined) {
    const parsed = parseAyudasFacts(b.ayudas)
    if (!parsed) return null
    ayudas = parsed
  }

  const cif = typeof b.cif === 'string' ? b.cif.trim().toUpperCase() : ''
  const name = typeof b.name === 'string' ? b.name.trim() : ''

  if (!cif || !CIF_RE.test(cif)) return null
  if (!name || name.length < 2) return null

  return {
    cif,
    name,
    cnaeCodes: Array.isArray(b.cnaeCodes)
      ? b.cnaeCodes.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : [],
    taxRegime: typeof b.taxRegime === 'string' && b.taxRegime.trim() ? b.taxRegime.trim() : null,
    entityType: typeof b.entityType === 'string' && b.entityType.trim() ? b.entityType.trim() : null,
    provincia: typeof b.provincia === 'string' && b.provincia.trim() ? b.provincia.trim() : null,
    comunidad: typeof b.comunidad === 'string' && b.comunidad.trim() ? b.comunidad.trim() : null,
    convenioColectivo: typeof b.convenioColectivo === 'string' && b.convenioColectivo.trim() ? b.convenioColectivo.trim() : null,
    numEmployees: typeof b.numEmployees === 'number' && b.numEmployees >= 0 ? Math.floor(b.numEmployees) : 0,
    ...(ayudas ? { ayudas } : {}),
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const input = validateClientInput(body)
  if (!input) {
    return badRequest('Datos de cliente inválidos. CIF y nombre son obligatorios.')
  }

  const client = await createClient(user.gestoriaId, input)
  if (!client) {
    return NextResponse.json({ error: 'Error al crear el cliente' }, { status: 500 })
  }

  return NextResponse.json(client, { status: 201 })
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return badRequest('Cuerpo de la petición inválido')
  }

  const { id } = body as Record<string, unknown>
  if (!isValidUUID(id)) {
    return badRequest('ID de cliente inválido')
  }

  const input = validateClientInput(body)
  if (!input) {
    return badRequest('Datos de cliente inválidos. CIF y nombre son obligatorios.')
  }

  const client = await updateClient(id, user.gestoriaId, input)
  if (!client) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
  }

  return NextResponse.json(client)
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  const id = searchParams.get('id')
  if (!isValidUUID(id)) {
    return badRequest('ID de cliente inválido')
  }

  const deleted = await deleteClient(id, user.gestoriaId)
  if (!deleted) {
    return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
