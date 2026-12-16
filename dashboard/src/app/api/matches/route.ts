import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchMatchesPage, updateMatchStatus, bulkUpdateMatches, MATCH_SORT_KEYS, type BulkMatchChange } from '@/lib/queries'
import { sql } from '@/lib/db'
import { isValidUUID as isUUID, parseUUID, parseEnum, parseDate, parsePagination, sanitizeSearchTerm, MATCH_STATUSES, PRIORITIES, badRequest } from '@/lib/validate'

// Demo / no-DB mode uses mock ids (m1…m5) that are not UUIDs.
const DEMO_ID_RE = /^[A-Za-z0-9_-]{1,64}$/
function isValidUUID(value: unknown): value is string {
  return isUUID(value) || (!sql && typeof value === 'string' && DEMO_ID_RE.test(value))
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  const { offset, limit } = parsePagination(searchParams.get('page'), searchParams.get('limit'))

  const page = await fetchMatchesPage(user.gestoriaId, {
    status: parseEnum(searchParams.get('status'), MATCH_STATUSES) ?? undefined,
    priority: parseEnum(searchParams.get('priority'), PRIORITIES) ?? undefined,
    search: sanitizeSearchTerm(searchParams.get('q')),
    regulationId: parseUUID(searchParams.get('regulation')),
    assignees: searchParams
      .getAll('assignee')
      .map((a) => sanitizeSearchTerm(a, 200))
      .filter((a): a is string => !!a)
      .slice(0, 5),
    overdueOnly: searchParams.get('overdue') === '1',
    openOnly: searchParams.get('open') === '1',
    sort: parseEnum(searchParams.get('sort'), MATCH_SORT_KEYS) ?? undefined,
    dir: searchParams.get('dir') === 'desc' ? 'desc' : 'asc',
    offset,
    limit,
  })
  return NextResponse.json(page)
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

  const { id, ids, action, status, assignedTo, until } = body as Record<string, unknown>

  // Bulk path: { ids: [...], action: 'status' | 'reassign' | 'snooze', ... }
  if (ids !== undefined) {
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || !ids.every(isValidUUID)) {
      return badRequest('Lista de IDs inválida')
    }
    let change: BulkMatchChange
    if (action === 'status') {
      const st = parseEnum(status, MATCH_STATUSES)
      if (!st) return badRequest('Estado inválido')
      change = { action, status: st }
    } else if (action === 'reassign') {
      const name = sanitizeSearchTerm(assignedTo, 120)
      if (!name) return badRequest('Responsable inválido')
      change = { action, assignedTo: name }
    } else if (action === 'snooze') {
      const d = parseDate(until)
      if (!d) return badRequest('Fecha inválida')
      change = { action, until: d }
    } else {
      return badRequest('Acción inválida')
    }
    const updated = await bulkUpdateMatches(ids as string[], user.gestoriaId, change)
    return NextResponse.json({ ok: true, updated })
  }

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
