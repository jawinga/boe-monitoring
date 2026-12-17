import postgres from 'postgres'

const connectionString = process.env.DATABASE_URL

// SECURITY: Verify DATABASE_URL is never exposed to the browser.
// Only server components and API routes should import this module.
if (typeof window !== 'undefined') {
  throw new Error('[db] This module must only be imported on the server side')
}

/**
 * Singleton postgres.js client for the dashboard.
 * Returns null if DATABASE_URL is not set, allowing graceful fallback to mock data.
 */
function createSqlClient(): postgres.Sql | null {
  if (!connectionString) {
    console.warn('[db] DATABASE_URL not set — database queries will fall back to mock data')
    return null
  }

  // Hosted Postgres requires SSL. Only an explicit sslmode=disable in the URL
  // (the local Docker container, which has no TLS) turns it off.
  const sslDisabled = /[?&]sslmode=disable(&|$)/.test(connectionString)

  return postgres(connectionString, {
    ssl: sslDisabled ? false : 'require',
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  })
}

export const sql = createSqlClient()
