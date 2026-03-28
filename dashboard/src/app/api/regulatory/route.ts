import { NextRequest, NextResponse } from 'next/server'
import { fetchRegulatoryItems } from '@/lib/queries'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const date = searchParams.get('date') ?? undefined

  const items = await fetchRegulatoryItems(date)
  return NextResponse.json(items)
}
