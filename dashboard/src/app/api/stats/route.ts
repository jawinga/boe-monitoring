import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchStats } from '@/lib/queries'

export async function GET() {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const stats = await fetchStats(user.gestoriaId)
  return NextResponse.json(stats)
}
