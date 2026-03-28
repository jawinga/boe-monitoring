import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Disable the X-Powered-By header to avoid leaking framework info
  poweredByHeader: false,

  // SECURITY TODO: Tighten image domains once known
  images: {
    remotePatterns: [],
  },

  // Additional security headers as a fallback (middleware also sets these).
  // These apply to all routes including static assets that middleware may skip.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
}

export default nextConfig
