import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchMatches, updateMatchStatus } from '@/lib/queries'
import { isValidUUID, parseEnum, MATCH_STATUSES, badRequest } from '@/lib/validate'

export async function GET(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  const status = searchParams.get('status') ?? undefined

  const matches = await fetchMatches(user.gestoriaId, status)
  return NextResponse.json(matches)
}

export async function PATCH(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return badRequest('Cuerpo de la petición inválido')
  }

  const { id, status } = body as Record<string, unknown>

  if (!isValidUUID(id)) {
    return badRequest('ID de coincidencia inválido')
  }

  const validStatus = parseEnum(status, MATCH_STATUSES)
  if (!validStatus) {
    return badRequest('Estado inválido. Valores permitidos: pendiente, en_curso, completada, descartada')
  }

  const updated = await updateMatchStatus(id, user.gestoriaId, validStatus)
  if (!updated) {
    return NextResponse.json({ error: 'Coincidencia no encontrada' }, { status: 404 })
  }

  return NextResponse.json({ ok: true, status: validStatus })
}
