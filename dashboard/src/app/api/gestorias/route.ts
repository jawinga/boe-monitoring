import { NextResponse } from 'next/server'
import { fetchGestorias } from '@/lib/queries'

// Public endpoint — used by the registration form to list available gestorías
export async function GET() {
  const gestorias = await fetchGestorias()
  return NextResponse.json(gestorias)
}
