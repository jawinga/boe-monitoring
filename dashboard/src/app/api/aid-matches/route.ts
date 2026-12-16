import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchAidMatches, fetchAidCountsByClient, updateAidMatch, type AidMatchChange } from '@/lib/queries'
import { DISCARD_REASON_VALUES } from '@/lib/ayudas'
import { isValidUUID, parseUUID, parseEnum, parseDate, sanitizeSearchTerm, badRequest, MATCH_STATUSES } from '@/lib/validate'

export async function GET(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  if (searchParams.get('counts') === '1') {
    return NextResponse.json({ byClient: await fetchAidCountsByClient(user.gestoriaId) })
  }

  const items = await fetchAidMatches(user.gestoriaId, {
    clientId: parseUUID(searchParams.get('client')),
    status: parseEnum(searchParams.get('status'), MATCH_STATUSES) ?? undefined,
    openOnly: searchParams.get('open') === '1',
  })
  return NextResponse.json({ items })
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
  const { id, status, assignee, snoozedUntil, discardReason } = body as Record<string, unknown>
  if (!isValidUUID(id)) return badRequest('ID inválido')

  const change: AidMatchChange = {}
  if (status !== undefined) {
    const st = parseEnum(status, MATCH_STATUSES)
    if (!st) return badRequest('Estado inválido')
    change.status = st
  }
  if (change.status === 'descartada') {
    // Discarding always needs a one-click reason (feeds back into the exclusion rules)
    const reason = parseEnum(discardReason, DISCARD_REASON_VALUES)
    if (!reason) return badRequest('Indica el motivo del descarte')
    change.discardReason = reason
  } else if (discardReason !== undefined && discardReason !== null) {
    return badRequest('El motivo solo aplica al descartar')
  }
  if (assignee !== undefined) {
    if (assignee === null || assignee === '') change.assignee = null
    else {
      const name = sanitizeSearchTerm(assignee, 120)
      if (!name) return badRequest('Responsable inválido')
      change.assignee = name
    }
  }
  if (snoozedUntil !== undefined) {
    if (snoozedUntil === null) change.snoozedUntil = null
    else {
      const d = parseDate(snoozedUntil)
      if (!d) return badRequest('Fecha inválida')
      change.snoozedUntil = d
    }
  }
  if (Object.keys(change).length === 0) return badRequest('Nada que actualizar')

  const ok = await updateAidMatch(id, user.gestoriaId, change)
  if (!ok) return NextResponse.json({ error: 'Ayuda no encontrada' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
