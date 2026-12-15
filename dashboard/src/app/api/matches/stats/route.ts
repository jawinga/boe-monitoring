import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchMatchStats } from '@/lib/queries'

export async function GET() {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  return NextResponse.json(await fetchMatchStats(user.gestoriaId))
}
