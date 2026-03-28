import { NextRequest, NextResponse } from 'next/server'
import { fetchClients } from '@/lib/queries'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const gestoriaId = searchParams.get('gestoria_id') ?? undefined

  const clients = await fetchClients(gestoriaId)
  return NextResponse.json(clients)
}
