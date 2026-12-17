import { sql } from './db'

export interface TodayFigures {
  /** ISO date (YYYY-MM-DD) of the most recent BOE day in the database. */
  date: string
  /** Disposiciones ingested for that day. */
  published: number
  /** Distinct disposiciones of that day matched to the demo cartera. Null when no demo cartera is configured. */
  matched: number | null
}

/**
 * Real figures for the marketing strip. Returns null when the database is
 * unavailable or empty: the page then shows no numbers at all (never invented ones).
 *
 * "Cartera de ejemplo" = the gestoría in DEMO_GESTORIA_ID (the demo dashboard).
 * If a day has no run yet, we fall back to the last day that does.
 */
export async function fetchTodayFigures(): Promise<TodayFigures | null> {
  if (!sql) return null
  try {
    const latest = await sql`
      SELECT MAX(publication_date)::text AS d
      FROM regulatory_items
      WHERE source = 'BOE' AND publication_date <= CURRENT_DATE
    `
    const date: string | null = latest[0]?.d ?? null
    if (!date) return null

    const [published] = await sql`
      SELECT COUNT(*)::int AS n FROM regulatory_items
      WHERE source = 'BOE' AND publication_date = ${date}
    `

    const demoId = process.env.DEMO_GESTORIA_ID
    let matched: number | null = null
    if (demoId) {
      const [m] = await sql`
        SELECT COUNT(DISTINCT m.regulatory_item_id)::int AS n
        FROM matches m
        JOIN regulatory_items r ON r.id = m.regulatory_item_id
        WHERE m.gestoria_id = ${demoId}
          AND r.source = 'BOE'
          AND r.publication_date = ${date}
      `
      matched = m?.n ?? 0
    }

    return { date, published: published?.n ?? 0, matched }
  } catch (error) {
    console.error('[landing] fetchTodayFigures failed, showing no figures:', error)
    return null
  }
}

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** "17 de diciembre de 2026" from an ISO date, without timezone drift. */
export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} de ${MONTHS[m - 1]} de ${y}`
}
