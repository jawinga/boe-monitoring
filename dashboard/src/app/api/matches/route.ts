import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchMatches } from '@/lib/queries'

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
