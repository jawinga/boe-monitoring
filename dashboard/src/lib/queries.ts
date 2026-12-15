import { sql } from './db'
import {
  STATS,
  REGULATORY_ITEMS,
  CLIENT_MATCHES,
  type RegulatoryItem,
  type ClientMatch,
  type DashboardStats,
} from './mock-data'

// SECURITY NOTE: All queries use postgres.js tagged template literals which
// are inherently parameterised (safe from SQL injection). Never use string
// concatenation or template literals outside the sql`` tag for user input.
//
// SECURITY NOTE: Queries intentionally exclude `full_text` and
// `raw_api_response` columns to avoid leaking large/internal data to the
// frontend. If you need full text, create a dedicated server-only endpoint.

// SECURITY TODO: Add rate limiting for API routes that call these functions.

// ---------------------------------------------------------------------------
// Section label mapping
// ---------------------------------------------------------------------------
const SECTION_LABELS: Record<string, string> = {
  I: 'Disposiciones generales',
  II: 'Autoridades y personal',
  III: 'Otras disposiciones',
  IV: 'Administraci\u00f3n de Justicia',
  V: 'Anuncios',
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function derivePriority(section: string | null): 'alta' | 'media' | 'baja' | 'informativa' {
  switch (section) {
    case 'I': return 'alta'
    case 'II': return 'media'
    case 'III': return 'media'
    default: return 'baja'
  }
}

// ---------------------------------------------------------------------------
// Regulatory Items
// ---------------------------------------------------------------------------

export async function fetchRegulatoryItems(date?: string): Promise<RegulatoryItem[]> {
  if (!sql) return REGULATORY_ITEMS

  try {
    const targetDate = date ?? new Date().toISOString().slice(0, 10)

    const rows = await sql`
      SELECT
        id,
        identificador,
        source,
        section,
        department,
        title,
        ai_summary,
        publication_date,
        effective_date,
        deadline,
        affected_sectors
      FROM regulatory_items
      WHERE publication_date = ${targetDate}
      ORDER BY section ASC, department ASC
    `

    if (rows.length === 0) return []

    return rows.map((row) => ({
      id: row.id,
      boeRef: row.identificador ?? '',
      section: row.section ?? '',
      sectionLabel: SECTION_LABELS[row.section ?? ''] ?? row.section ?? '',
      department: row.department ?? '',
      title: row.title,
      aiSummary: row.ai_summary ?? '',
      publicationDate: row.publication_date?.toISOString?.().slice(0, 10) ?? targetDate,
      effectiveDate: row.effective_date?.toISOString?.().slice(0, 10) ?? null,
      deadline: row.deadline?.toISOString?.().slice(0, 10) ?? null,
      priority: derivePriority(row.section),
      affectedSectors: row.affected_sectors ?? [],
    }))
  } catch (error) {
    console.error('[queries] fetchRegulatoryItems failed, falling back to mock data:', error)
    return REGULATORY_ITEMS
  }
}

// ---------------------------------------------------------------------------
// Client Matches
// ---------------------------------------------------------------------------

export async function fetchMatches(
  gestoriaId: string,
  status?: string
): Promise<ClientMatch[]> {
  if (!sql) return CLIENT_MATCHES

  try {
    const rows = await sql`
      SELECT
        m.id,
        c.name   AS client_name,
        c.cif    AS client_cif,
        m.regulatory_item_id,
        ri.title AS regulatory_title,
        m.required_action,
        m.impact_summary,
        ri.full_text_url AS source_url,
        m.deadline,
        m.priority,
        m.assigned_to,
        m.status
      FROM matches m
      JOIN clients c ON c.id = m.client_id
      JOIN regulatory_items ri ON ri.id = m.regulatory_item_id
      WHERE
        m.gestoria_id = ${gestoriaId}
        AND (${status ?? null}::text IS NULL OR m.status = ${status ?? null})
      ORDER BY
        CASE m.priority
          WHEN 'alta' THEN 0
          WHEN 'media' THEN 1
          WHEN 'baja' THEN 2
          ELSE 3
        END,
        m.deadline ASC NULLS LAST
    `

    if (rows.length === 0) return []

    return rows.map((row) => ({
      id: row.id,
      clientName: row.client_name,
      clientCIF: row.client_cif,
      regulatoryItemId: row.regulatory_item_id,
      regulatoryTitle: row.regulatory_title ?? '',
      requiredAction: row.required_action ?? '',
      impactSummary: row.impact_summary ?? null,
      sourceUrl: row.source_url ?? null,
      deadline: row.deadline?.toISOString?.().slice(0, 10) ?? null,
      priority: row.priority ?? 'informativa',
      assignedTo: row.assigned_to ?? '',
      status: row.status ?? 'pendiente',
    }))
  } catch (error) {
    console.error('[queries] fetchMatches failed, falling back to mock data:', error)
    return CLIENT_MATCHES
  }
}

// ---------------------------------------------------------------------------
// Dashboard Stats
// ---------------------------------------------------------------------------

export async function fetchStats(gestoriaId: string): Promise<DashboardStats> {
  if (!sql) return STATS

  try {
    const today = new Date().toISOString().slice(0, 10)

    // Compute end-of-week (Sunday)
    const now = new Date()
    const dayOfWeek = now.getDay()
    const endOfWeek = new Date(now)
    endOfWeek.setDate(now.getDate() + (7 - dayOfWeek))
    const endOfWeekStr = endOfWeek.toISOString().slice(0, 10)

    const [boeItems, activeMatches, pendingActions, dueThisWeek, overdue, lastSync] = await Promise.all([
      sql`SELECT COUNT(*)::int AS count FROM regulatory_items WHERE publication_date = ${today}`,
      sql`SELECT COUNT(*)::int AS count FROM matches WHERE gestoria_id = ${gestoriaId} AND status IN ('pendiente', 'en_curso')`,
      sql`SELECT COUNT(*)::int AS count FROM matches WHERE gestoria_id = ${gestoriaId} AND status = 'pendiente'`,
      sql`SELECT COUNT(*)::int AS count FROM matches WHERE gestoria_id = ${gestoriaId} AND status IN ('pendiente', 'en_curso') AND deadline BETWEEN ${today} AND ${endOfWeekStr}`,
      sql`SELECT COUNT(*)::int AS count FROM matches WHERE gestoria_id = ${gestoriaId} AND status IN ('pendiente', 'en_curso') AND deadline < ${today}`,
      sql`SELECT MAX(created_at) AS last_sync FROM regulatory_items`,
    ])

    const result: DashboardStats = {
      boeItemsToday: boeItems[0]?.count ?? 0,
      activeMatches: activeMatches[0]?.count ?? 0,
      pendingActions: pendingActions[0]?.count ?? 0,
      dueThisWeek: dueThisWeek[0]?.count ?? 0,
      overdueCount: overdue[0]?.count ?? 0,
      lastSyncAt: lastSync[0]?.last_sync?.toISOString?.() ?? null,
    }

    return result
  } catch (error) {
    console.error('[queries] fetchStats failed, falling back to mock data:', error)
    return STATS
  }
}

// ---------------------------------------------------------------------------
// Gestorías (for registration dropdown)
// ---------------------------------------------------------------------------

export interface GestoriaOption {
  id: string
  name: string
}

export async function fetchGestorias(): Promise<GestoriaOption[]> {
  if (!sql) return []

  try {
    const rows = await sql`
      SELECT id, name FROM gestorias ORDER BY name ASC
    `
    return rows.map((row) => ({ id: row.id, name: row.name }))
  } catch (error) {
    console.error('[queries] fetchGestorias failed:', error)
    return []
  }
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------

export interface ClientProfile {
  id: string
  gestoriaId: string
  cif: string
  name: string
  cnaeCodes: string[]
  taxRegime: string | null
  entityType: string | null
  provincia: string | null
  comunidad: string | null
  convenioColectivo: string | null
  numEmployees: number
}

const MOCK_CLIENTS: ClientProfile[] = [
  { id: 'c1', gestoriaId: 'mock', cif: 'B12345678', name: 'Talleres García S.L.', cnaeCodes: ['4520'], taxRegime: 'general', entityType: 'SL', provincia: 'Madrid', comunidad: 'Comunidad de Madrid', convenioColectivo: 'Metal', numEmployees: 12 },
  { id: 'c2', gestoriaId: 'mock', cif: 'B87654321', name: 'Restaurante El Patio S.L.', cnaeCodes: ['5610'], taxRegime: 'general', entityType: 'SL', provincia: 'Sevilla', comunidad: 'Andalucía', convenioColectivo: 'Hostelería', numEmployees: 8 },
  { id: 'c3', gestoriaId: 'mock', cif: 'A11223344', name: 'Consultoría Técnica S.A.', cnaeCodes: ['7022'], taxRegime: 'general', entityType: 'SA', provincia: 'Barcelona', comunidad: 'Cataluña', convenioColectivo: 'Oficinas y despachos', numEmployees: 35 },
  { id: 'c4', gestoriaId: 'mock', cif: 'B55667788', name: 'Clínica Dental Pérez', cnaeCodes: ['8623'], taxRegime: 'general', entityType: 'SL', provincia: 'Valencia', comunidad: 'Comunitat Valenciana', convenioColectivo: 'Sanidad privada', numEmployees: 6 },
  { id: 'c5', gestoriaId: 'mock', cif: 'B99001122', name: 'Transportes Norte S.L.', cnaeCodes: ['4941'], taxRegime: 'general', entityType: 'SL', provincia: 'Bizkaia', comunidad: 'País Vasco', convenioColectivo: 'Transporte de mercancías', numEmployees: 22 },
]

export async function fetchClients(gestoriaId: string): Promise<ClientProfile[]> {
  if (!sql) return MOCK_CLIENTS

  try {
    const rows = await sql`
      SELECT
        id,
        gestoria_id,
        cif,
        name,
        cnae_codes,
        tax_regime,
        entity_type,
        provincia,
        comunidad,
        convenio_colectivo,
        num_employees
      FROM clients
      WHERE gestoria_id = ${gestoriaId}
      ORDER BY name ASC
    `

    return rows.map((row) => ({
      id: row.id,
      gestoriaId: row.gestoria_id,
      cif: row.cif,
      name: row.name,
      cnaeCodes: row.cnae_codes ?? [],
      taxRegime: row.tax_regime,
      entityType: row.entity_type,
      provincia: row.provincia,
      comunidad: row.comunidad,
      convenioColectivo: row.convenio_colectivo,
      numEmployees: row.num_employees ?? 0,
    }))
  } catch (error) {
    console.error('[queries] fetchClients failed, falling back to mock data:', error)
    return MOCK_CLIENTS
  }
}

// ---------------------------------------------------------------------------
// Client Mutations
// ---------------------------------------------------------------------------

export interface ClientInput {
  cif: string
  name: string
  cnaeCodes: string[]
  taxRegime: string | null
  entityType: string | null
  provincia: string | null
  comunidad: string | null
  convenioColectivo: string | null
  numEmployees: number
}

export async function createClient(
  gestoriaId: string,
  input: ClientInput,
): Promise<ClientProfile | null> {
  if (!sql) return null

  const rows = await sql`
    INSERT INTO clients (
      gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
      provincia, comunidad, convenio_colectivo, num_employees
    ) VALUES (
      ${gestoriaId}, ${input.cif}, ${input.name}, ${input.cnaeCodes},
      ${input.taxRegime}, ${input.entityType}, ${input.provincia},
      ${input.comunidad}, ${input.convenioColectivo}, ${input.numEmployees}
    )
    RETURNING id, gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
              provincia, comunidad, convenio_colectivo, num_employees
  `

  if (rows.length === 0) return null
  const row = rows[0]
  return {
    id: row.id,
    gestoriaId: row.gestoria_id,
    cif: row.cif,
    name: row.name,
    cnaeCodes: row.cnae_codes ?? [],
    taxRegime: row.tax_regime,
    entityType: row.entity_type,
    provincia: row.provincia,
    comunidad: row.comunidad,
    convenioColectivo: row.convenio_colectivo,
    numEmployees: row.num_employees ?? 0,
  }
}

export async function updateClient(
  clientId: string,
  gestoriaId: string,
  input: ClientInput,
): Promise<ClientProfile | null> {
  if (!sql) return null

  const rows = await sql`
    UPDATE clients SET
      cif = ${input.cif},
      name = ${input.name},
      cnae_codes = ${input.cnaeCodes},
      tax_regime = ${input.taxRegime},
      entity_type = ${input.entityType},
      provincia = ${input.provincia},
      comunidad = ${input.comunidad},
      convenio_colectivo = ${input.convenioColectivo},
      num_employees = ${input.numEmployees},
      updated_at = now()
    WHERE id = ${clientId} AND gestoria_id = ${gestoriaId}
    RETURNING id, gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
              provincia, comunidad, convenio_colectivo, num_employees
  `

  if (rows.length === 0) return null
  const row = rows[0]
  return {
    id: row.id,
    gestoriaId: row.gestoria_id,
    cif: row.cif,
    name: row.name,
    cnaeCodes: row.cnae_codes ?? [],
    taxRegime: row.tax_regime,
    entityType: row.entity_type,
    provincia: row.provincia,
    comunidad: row.comunidad,
    convenioColectivo: row.convenio_colectivo,
    numEmployees: row.num_employees ?? 0,
  }
}

export async function deleteClient(
  clientId: string,
  gestoriaId: string,
): Promise<boolean> {
  if (!sql) return false

  const rows = await sql`
    DELETE FROM clients
    WHERE id = ${clientId} AND gestoria_id = ${gestoriaId}
    RETURNING id
  `
  return rows.length > 0
}

// ---------------------------------------------------------------------------
// Match Status Update
// ---------------------------------------------------------------------------

export async function updateMatchStatus(
  matchId: string,
  gestoriaId: string,
  status: 'pendiente' | 'en_curso' | 'completada' | 'descartada',
): Promise<boolean> {
  if (!sql) return false

  const rows = await sql`
    UPDATE matches SET
      status = ${status},
      updated_at = now()
    WHERE id = ${matchId} AND gestoria_id = ${gestoriaId}
    RETURNING id
  `
  return rows.length > 0
}

/** Bulk insert for CSV import. Skips CIFs the gestoría already has. */
export async function importClients(
  gestoriaId: string,
  inputs: ClientInput[],
): Promise<{ created: number; skipped: number } | null> {
  if (!sql) return null

  const existing = await sql`SELECT cif FROM clients WHERE gestoria_id = ${gestoriaId}`
  const seen = new Set(existing.map((r) => String(r.cif).toUpperCase()))
  const fresh: ClientInput[] = []
  for (const c of inputs) {
    if (seen.has(c.cif)) continue
    seen.add(c.cif)
    fresh.push(c)
  }

  if (fresh.length > 0) {
    await sql.begin(async (trx) => {
      const tx = trx as unknown as NonNullable<typeof sql>
      for (const c of fresh) {
        await tx`
          INSERT INTO clients (
            gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
            provincia, comunidad, convenio_colectivo, num_employees
          ) VALUES (
            ${gestoriaId}, ${c.cif}, ${c.name}, ${c.cnaeCodes}, ${c.taxRegime},
            ${c.entityType}, ${c.provincia}, ${c.comunidad},
            ${c.convenioColectivo}, ${c.numEmployees}
          )
        `
      }
    })
  }
  return { created: fresh.length, skipped: inputs.length - fresh.length }
}
