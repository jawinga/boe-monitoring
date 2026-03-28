import { NextRequest, NextResponse } from 'next/server'
import { fetchMatches } from '@/lib/queries'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const gestoriaId = searchParams.get('gestoria_id') ?? undefined
  const status = searchParams.get('status') ?? undefined

  const matches = await fetchMatches(gestoriaId, status)
  return NextResponse.json(matches)
}
