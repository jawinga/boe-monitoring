import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Next.js middleware that adds security headers to every response.
 *
 * SECURITY TODO: Add rate limiting for API routes in production.
 * Consider using Vercel's built-in rate limiting or an edge middleware
 * solution (e.g., @upstash/ratelimit) for /api/* routes.
 */
export function middleware(request: NextRequest) {
  const response = NextResponse.next()

  // Prevent MIME-type sniffing
  response.headers.set('X-Content-Type-Options', 'nosniff')

  // Prevent clickjacking
  response.headers.set('X-Frame-Options', 'DENY')

  // Control referrer information
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Basic Content Security Policy
  // Next.js requires 'unsafe-inline' for scripts (hydration, RSC payloads).
  // Tighten in production with nonce-based CSP once all resource origins are known.
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' ws: wss:; frame-ancestors 'none';"
  )

  // Prevent browsers from caching sensitive API responses
  if (request.nextUrl.pathname.startsWith('/api/')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0')

    // SECURITY TODO: Restrict CORS in production to your dashboard domain.
    // For now, API routes are same-origin only (no CORS headers added).
  }

  return response
}

/**
 * Match all routes except Next.js internals and static assets.
 */
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
