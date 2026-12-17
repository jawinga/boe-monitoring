import postgres from 'postgres'

const connectionString = process.env.DATABASE_URL
// Fallback when DATABASE_URL is not set (local Docker): build the connection from parts.
const pgPassword = process.env.POSTGRES_PASSWORD

// SECURITY: Verify DATABASE_URL is never exposed to the browser.
// Only server components and API routes should import this module.
if (typeof window !== 'undefined') {
  throw new Error('[db] This module must only be imported on the server side')
}

/**
 * Singleton postgres.js client for the dashboard.
 * Returns null if neither DATABASE_URL nor POSTGRES_PASSWORD is set, allowing graceful fallback to mock data.
 */
function createSqlClient(): postgres.Sql | null {
  const pool = { max: 5, idle_timeout: 20, connect_timeout: 10 }

  if (!connectionString) {
    if (!pgPassword) {
      console.warn('[db] DATABASE_URL not set — database queries will fall back to mock data')
      return null
    }
    // Parts-based setup (no URL, so nothing to escape): the local container has
    // no TLS, so SSL is off unless POSTGRES_SSLMODE asks for it.
    return postgres({
      host: process.env.POSTGRES_HOST || 'localhost',
      port: Number(process.env.POSTGRES_PORT) || 5432,
      user: process.env.POSTGRES_USER || 'boe',
      password: pgPassword,
      database: process.env.POSTGRES_DB || 'boe_monitor',
      ssl: process.env.POSTGRES_SSLMODE === 'require' ? 'require' : false,
      ...pool,
    })
  }

  // Hosted Postgres requires SSL. Only an explicit sslmode=disable in the URL
  // (the local Docker container, which has no TLS) turns it off.
  const sslDisabled = /[?&]sslmode=disable(&|$)/.test(connectionString)

  return postgres(connectionString, {
    ssl: sslDisabled ? false : 'require',
    ...pool,
  })
}

export const sql = createSqlClient()
