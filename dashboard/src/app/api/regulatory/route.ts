import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth'
import { fetchRegulatoryItems } from '@/lib/queries'

export async function GET(request: NextRequest) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = request.nextUrl
  const date = searchParams.get('date') ?? undefined

  const items = await fetchRegulatoryItems(date)
  return NextResponse.json(items)
}
