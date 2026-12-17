import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createSupabaseMiddlewareClient } from '@/lib/supabase/middleware'

const PUBLIC_ROUTES = ['/login', '/register', '/auth/callback', '/api/gestorias']

// Marketing site: public for everyone, never redirects anonymous visitors to /login.
const MARKETING_ROUTES = ['/aviso-legal', '/privacidad']
const MARKETING_PREFIXES = ['/landing/', '/brand/']

function isMarketingRoute(pathname: string): boolean {
  return (
    pathname === '/' ||
    MARKETING_ROUTES.includes(pathname) ||
    MARKETING_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  )
}

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some((route) => pathname.startsWith(route))
}

// Living design-system preview: public, but ONLY outside production.
function isDesignPreview(pathname: string): boolean {
  return process.env.NODE_ENV !== 'production' && (pathname === '/design' || pathname.startsWith('/design/'))
}

function applySecurityHeaders(response: NextResponse, request: NextRequest) {
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  response.headers.set(
    'Content-Security-Policy',
    `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' ${supabaseUrl} ws: wss:; frame-ancestors 'none';`
  )

  if (request.nextUrl.pathname.startsWith('/api/')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0')
  }
}

export async function middleware(request: NextRequest) {
  if (isDesignPreview(request.nextUrl.pathname)) {
    const open = NextResponse.next()
    applySecurityHeaders(open, request)
    return open
  }

  const { supabase, response } = await createSupabaseMiddlewareClient(request)

  // Refresh session — this must happen before any auth check
  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Signed-in users skip the marketing home and land on their dashboard.
  if (user && pathname === '/') {
    const redirectResponse = NextResponse.redirect(new URL('/resumen', request.url))
    applySecurityHeaders(redirectResponse, request)
    return redirectResponse
  }

  if (isMarketingRoute(pathname)) {
    applySecurityHeaders(response, request)
    return response
  }

  // Redirect unauthenticated users to /login (unless on a public route)
  if (!user && !isPublicRoute(pathname)) {
    const loginUrl = new URL('/login', request.url)
    const redirectResponse = NextResponse.redirect(loginUrl)
    applySecurityHeaders(redirectResponse, request)
    return redirectResponse
  }

  // Redirect authenticated users away from auth pages
  if (user && isPublicRoute(pathname)) {
    const homeUrl = new URL('/resumen', request.url)
    const redirectResponse = NextResponse.redirect(homeUrl)
    applySecurityHeaders(redirectResponse, request)
    return redirectResponse
  }

  applySecurityHeaders(response, request)
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
