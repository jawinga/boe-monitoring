import { sql } from './db'
import {
  STATS,
  REGULATORY_ITEMS,
  CLIENT_MATCHES,
  type RegulatoryItem,
  type ClientMatch,
  type DashboardStats,
} from './mock-data'
import { MOCK_AIDS } from './mock-aids'
import {
  ayudasFactsFromMetadata,
  ayudasFactsToMetadata,
  AYUDAS_FIELD_KEYS,
  EMPTY_AYUDAS_FACTS,
  normalizeChecks,
  normalizeTier,
  normalizeVerdict,
  type AidCheck,
  type AidTier,
  type AidVerifierVerdict,
  type ClientAyudasFacts,
  type DiscardReason,
} from './ayudas'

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
        affected_sectors,
        is_subvencion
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
      isSubvencion: Boolean(row.is_subvencion),
    }))
  } catch (error) {
    console.error('[queries] fetchRegulatoryItems failed, falling back to mock data:', error)
    return REGULATORY_ITEMS
  }
}

// ---------------------------------------------------------------------------
// Client Matches
// ---------------------------------------------------------------------------

export interface MatchPageOptions {
  status?: string
  priority?: string
  search?: string | null
  /** Only matches for this regulatory item (uuid) */
  regulationId?: string | null
  /** Only matches assigned to one of these names/emails (case-insensitive) */
  assignees?: string[]
  /** Only open matches whose deadline has passed */
  overdueOnly?: boolean
  /** Hide completed and discarded matches */
  openOnly?: boolean
  sort?: MatchSortKey
  dir?: 'asc' | 'desc'
  offset?: number
  limit?: number
}

export const MATCH_SORT_KEYS = ['priority', 'client', 'deadline', 'assigned', 'status'] as const
export type MatchSortKey = (typeof MATCH_SORT_KEYS)[number]

export interface MatchPage {
  items: ClientMatch[]
  total: number
  counts: { pendiente: number; en_curso: number; completada: number; descartada: number; overdue: number }
}

const PRIORITY_RANK: Record<string, number> = { alta: 0, media: 1, baja: 2, informativa: 3 }

// Demo / no-DB mode: mutations live in process memory so /g and the queue
// (and any reload) see the same state until the server restarts.
// Stored on globalThis: route handlers and pages get separate module copies.
const demoSnoozeGlobal = globalThis as unknown as { __boeDemoSnoozed?: Map<string, string> }
const demoSnoozed = (demoSnoozeGlobal.__boeDemoSnoozed ??= new Map<string, string>())

function demoUpdate(ids: string[], apply: (m: (typeof CLIENT_MATCHES)[number]) => void): number {
  let n = 0
  for (const m of CLIENT_MATCHES) {
    if (ids.includes(m.id)) {
      apply(m)
      n++
    }
  }
  return n
}

function inMemoryMatches(opts: MatchPageOptions): MatchPage {
  const today = new Date().toISOString().slice(0, 10)
  const term = opts.search?.toLowerCase()
  const assignees = opts.assignees?.length ? opts.assignees.map((a) => a.trim().toLowerCase()) : undefined
  const base = CLIENT_MATCHES.filter(
    (m) =>
      !((demoSnoozed.get(m.id) ?? '') > today) &&
      (!opts.regulationId || m.regulatoryItemId === opts.regulationId) &&
      (!assignees || assignees.includes(m.assignedTo.trim().toLowerCase())) &&
      (!opts.openOnly || (m.status !== 'completada' && m.status !== 'descartada')) &&
      (!term ||
      [m.clientName, m.clientCIF, m.regulatoryTitle, m.requiredAction, m.assignedTo].some((f) =>
        f.toLowerCase().includes(term),
      )),
  )
  const counts = {
    pendiente: base.filter((m) => m.status === 'pendiente').length,
    en_curso: base.filter((m) => m.status === 'en_curso').length,
    completada: base.filter((m) => m.status === 'completada').length,
    descartada: base.filter((m) => m.status === 'descartada').length,
    overdue: base.filter(
      (m) => m.deadline && m.deadline < today && m.status !== 'completada' && m.status !== 'descartada',
    ).length,
  }
  const rows = base.filter(
    (m) =>
      (!opts.status || m.status === opts.status) &&
      (!opts.priority || m.priority === opts.priority) &&
      (!opts.overdueOnly || (!!m.deadline && m.deadline < today && m.status !== 'completada' && m.status !== 'descartada')),
  )
  const dir = opts.dir === 'desc' ? -1 : 1
  const key = opts.sort ?? 'priority'
  rows.sort((a, b) => {
    switch (key) {
      case 'client': return dir * a.clientName.localeCompare(b.clientName)
      case 'assigned': return dir * a.assignedTo.localeCompare(b.assignedTo)
      case 'status': return dir * a.status.localeCompare(b.status)
      case 'deadline': return dir * (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
      default: return dir * ((PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3))
    }
  })
  const offset = opts.offset ?? 0
  return { items: rows.slice(offset, offset + (opts.limit ?? 50)), total: rows.length, counts }
}

export async function fetchMatchesPage(
  gestoriaId: string,
  opts: MatchPageOptions = {},
): Promise<MatchPage> {
  if (!sql) return inMemoryMatches(opts)

  try {
    const status = opts.status ?? null
    const priority = opts.priority ?? null
    const search = opts.search ? `%${opts.search.replace(/[\\%_]/g, '\\$&')}%` : null
    const limit = opts.limit ?? 50
    const offset = opts.offset ?? 0
    const dirSql = opts.dir === 'desc' ? sql`DESC` : sql`ASC`

    const orderBy = (() => {
      switch (opts.sort) {
        case 'client': return sql`c.name ${dirSql}`
        case 'assigned': return sql`m.assigned_to ${dirSql}`
        case 'status': return sql`m.status ${dirSql}`
        case 'deadline': return sql`m.deadline ${dirSql} NULLS LAST`
        default:
          return sql`CASE m.priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 WHEN 'baja' THEN 2 ELSE 3 END ${dirSql}, m.deadline ASC NULLS LAST`
      }
    })()

    const searchFilter = sql`(
      ${search}::text IS NULL
      OR c.name ILIKE ${search} OR c.cif ILIKE ${search}
      OR ri.title ILIKE ${search} OR m.required_action ILIKE ${search}
      OR m.assigned_to ILIKE ${search}
    )`
    const notSnoozed = sql`(m.snoozed_until IS NULL OR m.snoozed_until <= CURRENT_DATE)`
    const regulationId = opts.regulationId ?? null
    const assignees = opts.assignees?.length ? opts.assignees.map((a) => a.trim().toLowerCase()) : null
    const overdueOnly = opts.overdueOnly ?? false
    const openOnly = opts.openOnly ?? false
    // Scope filters apply to the page, the total and the per-status counts
    const scopeFilter = sql`(${regulationId}::uuid IS NULL OR m.regulatory_item_id = ${regulationId}::uuid)
      AND (${assignees}::text[] IS NULL OR lower(trim(m.assigned_to)) = ANY(${assignees}::text[]))
      AND (${openOnly}::boolean IS FALSE OR m.status NOT IN ('completada','descartada'))`
    const overdueFilter = sql`(${overdueOnly}::boolean IS FALSE
      OR (m.deadline < CURRENT_DATE AND m.status NOT IN ('completada','descartada')))`

    const [rows, totals] = await Promise.all([
      sql`
        SELECT m.id, c.name AS client_name, c.cif AS client_cif, m.regulatory_item_id,
               ri.title AS regulatory_title, m.required_action, m.impact_summary,
               ri.full_text_url AS source_url, m.deadline, m.priority,
               m.assigned_to, m.status
        FROM matches m
        JOIN clients c ON c.id = m.client_id
        JOIN regulatory_items ri ON ri.id = m.regulatory_item_id
        WHERE m.gestoria_id = ${gestoriaId} AND ${notSnoozed} AND ${searchFilter} AND ${scopeFilter}
          AND (${status}::text IS NULL OR m.status = ${status})
          AND (${priority}::text IS NULL OR m.priority = ${priority})
          AND ${overdueFilter}
        ORDER BY ${orderBy}, m.id
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`
        SELECT
          COUNT(*) FILTER (WHERE (${status}::text IS NULL OR m.status = ${status})
                           AND (${priority}::text IS NULL OR m.priority = ${priority})
                           AND ${overdueFilter})::int AS total,
          COUNT(*) FILTER (WHERE m.status = 'pendiente')::int  AS pendiente,
          COUNT(*) FILTER (WHERE m.status = 'en_curso')::int   AS en_curso,
          COUNT(*) FILTER (WHERE m.status = 'completada')::int AS completada,
          COUNT(*) FILTER (WHERE m.status = 'descartada')::int AS descartada,
          COUNT(*) FILTER (WHERE m.deadline < CURRENT_DATE
                           AND m.status NOT IN ('completada','descartada'))::int AS overdue
        FROM matches m
        JOIN clients c ON c.id = m.client_id
        JOIN regulatory_items ri ON ri.id = m.regulatory_item_id
        WHERE m.gestoria_id = ${gestoriaId} AND ${notSnoozed} AND ${searchFilter} AND ${scopeFilter}
      `,
    ])

    const t = totals[0]
    return {
      items: rows.map((row) => ({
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
      })),
      total: t?.total ?? 0,
      counts: {
        pendiente: t?.pendiente ?? 0,
        en_curso: t?.en_curso ?? 0,
        completada: t?.completada ?? 0,
        descartada: t?.descartada ?? 0,
        overdue: t?.overdue ?? 0,
      },
    }
  } catch (error) {
    console.error('[queries] fetchMatchesPage failed, falling back to mock data:', error)
    return inMemoryMatches(opts)
  }
}

// ---------------------------------------------------------------------------
// Aggregate stats (workload per client, affected clients per regulation)
// ---------------------------------------------------------------------------

export interface ClientWorkload {
  open: number
  overdue: number
  nextDeadline: string | null
}

export interface MatchStats {
  /** Keyed by upper-cased client CIF */
  byClient: Record<string, ClientWorkload>
  /** Distinct clients affected, keyed by regulatory item id */
  affectedByRegulation: Record<string, number>
}

function inMemoryStats(): MatchStats {
  const today = new Date().toISOString().slice(0, 10)
  const byClient: Record<string, ClientWorkload> = {}
  const clientsByReg: Record<string, Set<string>> = {}
  for (const m of CLIENT_MATCHES) {
    const cif = m.clientCIF.toUpperCase()
    if (m.status !== 'descartada') (clientsByReg[m.regulatoryItemId] ??= new Set()).add(cif)
    if (m.status === 'completada' || m.status === 'descartada') continue
    const w = (byClient[cif] ??= { open: 0, overdue: 0, nextDeadline: null })
    w.open += 1
    if (m.deadline) {
      if (m.deadline < today) w.overdue += 1
      if (!w.nextDeadline || m.deadline < w.nextDeadline) w.nextDeadline = m.deadline
    }
  }
  return {
    byClient,
    affectedByRegulation: Object.fromEntries(Object.entries(clientsByReg).map(([k, v]) => [k, v.size])),
  }
}

export async function fetchMatchStats(gestoriaId: string): Promise<MatchStats> {
  if (!sql) return inMemoryStats()

  try {
    const [clientRows, regRows] = await Promise.all([
      sql`
        SELECT upper(c.cif) AS cif,
               COUNT(*)::int AS open,
               COUNT(*) FILTER (WHERE m.deadline < CURRENT_DATE)::int AS overdue,
               MIN(m.deadline) AS next_deadline
        FROM matches m
        JOIN clients c ON c.id = m.client_id
        WHERE m.gestoria_id = ${gestoriaId} AND m.status NOT IN ('completada','descartada')
        GROUP BY upper(c.cif)
      `,
      sql`
        SELECT m.regulatory_item_id AS id, COUNT(DISTINCT m.client_id)::int AS affected
        FROM matches m
        WHERE m.gestoria_id = ${gestoriaId} AND m.status <> 'descartada'
        GROUP BY m.regulatory_item_id
      `,
    ])
    return {
      byClient: Object.fromEntries(
        clientRows.map((r) => [
          r.cif,
          { open: r.open, overdue: r.overdue, nextDeadline: r.next_deadline?.toISOString?.().slice(0, 10) ?? null },
        ]),
      ),
      affectedByRegulation: Object.fromEntries(regRows.map((r) => [r.id, r.affected])),
    }
  } catch (error) {
    console.error('[queries] fetchMatchStats failed, falling back to mock data:', error)
    return inMemoryStats()
  }
}

export async function fetchMatches(gestoriaId: string, status?: string): Promise<ClientMatch[]> {
  const page = await fetchMatchesPage(gestoriaId, { status, limit: 10000 })
  return page.items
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
  /** Facts used to check aid requirements (stored in clients.metadata) */
  ayudas: ClientAyudasFacts
}

const MOCK_CLIENTS: ClientProfile[] = [
  { id: 'c1', gestoriaId: 'mock', cif: 'B12345678', name: 'Talleres García S.L.', cnaeCodes: ['4520'], taxRegime: 'general', entityType: 'SL', provincia: 'Madrid', comunidad: 'Comunidad de Madrid', convenioColectivo: 'Metal', numEmployees: 12, ayudas: { ...EMPTY_AYUDAS_FACTS, facturacionAnual: 1_800_000, tamanoPyme: 'pequena' } },
  { id: 'c2', gestoriaId: 'mock', cif: 'B87654321', name: 'Restaurante El Patio S.L.', cnaeCodes: ['5610'], taxRegime: 'general', entityType: 'SL', provincia: 'Sevilla', comunidad: 'Andalucía', convenioColectivo: 'Hostelería', numEmployees: 8, ayudas: { ...EMPTY_AYUDAS_FACTS } },
  { id: 'c3', gestoriaId: 'mock', cif: 'A11223344', name: 'Consultoría Técnica S.A.', cnaeCodes: ['7022'], taxRegime: 'general', entityType: 'SA', provincia: 'Barcelona', comunidad: 'Cataluña', convenioColectivo: 'Oficinas y despachos', numEmployees: 35, ayudas: { facturacionAnual: 4_200_000, fechaConstitucion: '2008-05-14', tamanoPyme: 'mediana', deMinimisUsadoEur: 0, alCorrienteAeatSs: true } },
  { id: 'c4', gestoriaId: 'mock', cif: 'B55667788', name: 'Clínica Dental Pérez', cnaeCodes: ['8623'], taxRegime: 'general', entityType: 'SL', provincia: 'Valencia', comunidad: 'Comunitat Valenciana', convenioColectivo: 'Sanidad privada', numEmployees: 6, ayudas: { ...EMPTY_AYUDAS_FACTS, fechaConstitucion: '2015-02-01' } },
  { id: 'c5', gestoriaId: 'mock', cif: 'B99001122', name: 'Transportes Norte S.L.', cnaeCodes: ['4941'], taxRegime: 'general', entityType: 'SL', provincia: 'Bizkaia', comunidad: 'País Vasco', convenioColectivo: 'Transporte de mercancías', numEmployees: 22, ayudas: { ...EMPTY_AYUDAS_FACTS, fechaConstitucion: '2009-09-30', alCorrienteAeatSs: true } },
]

function rowToClient(row: Record<string, any>): ClientProfile { // eslint-disable-line @typescript-eslint/no-explicit-any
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
    ayudas: ayudasFactsFromMetadata(row.metadata),
  }
}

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
        num_employees,
        metadata
      FROM clients
      WHERE gestoria_id = ${gestoriaId}
      ORDER BY name ASC
    `

    return rows.map(rowToClient)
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
  /** Omitted = leave stored ayudas facts untouched */
  ayudas?: ClientAyudasFacts
}

const AYUDAS_KEYS_ARRAY: string[] = [...AYUDAS_FIELD_KEYS]

export async function createClient(
  gestoriaId: string,
  input: ClientInput,
): Promise<ClientProfile | null> {
  if (!sql) return null

  const rows = await sql`
    INSERT INTO clients (
      gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
      provincia, comunidad, convenio_colectivo, num_employees, metadata
    ) VALUES (
      ${gestoriaId}, ${input.cif}, ${input.name}, ${input.cnaeCodes},
      ${input.taxRegime}, ${input.entityType}, ${input.provincia},
      ${input.comunidad}, ${input.convenioColectivo}, ${input.numEmployees},
      ${JSON.stringify(ayudasFactsToMetadata(input.ayudas ?? EMPTY_AYUDAS_FACTS))}::jsonb
    )
    RETURNING id, gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
              provincia, comunidad, convenio_colectivo, num_employees, metadata
  `

  if (rows.length === 0) return null
  return rowToClient(rows[0])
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
      metadata = CASE WHEN ${input.ayudas !== undefined}
        THEN (COALESCE(metadata, '{}'::jsonb) - ${AYUDAS_KEYS_ARRAY}::text[])
             || ${JSON.stringify(ayudasFactsToMetadata(input.ayudas ?? EMPTY_AYUDAS_FACTS))}::jsonb
        ELSE metadata END,
      updated_at = now()
    WHERE id = ${clientId} AND gestoria_id = ${gestoriaId}
    RETURNING id, gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
              provincia, comunidad, convenio_colectivo, num_employees, metadata
  `

  if (rows.length === 0) return null
  return rowToClient(rows[0])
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
  if (!sql) return demoUpdate([matchId], (m) => { m.status = status }) > 0

  const rows = await sql`
    UPDATE matches SET
      status = ${status},
      updated_at = now()
    WHERE id = ${matchId} AND gestoria_id = ${gestoriaId}
    RETURNING id
  `
  return rows.length > 0
}

// ---------------------------------------------------------------------------
// Bulk match updates
// ---------------------------------------------------------------------------

export type BulkMatchChange =
  | { action: 'status'; status: 'pendiente' | 'en_curso' | 'completada' | 'descartada' }
  | { action: 'reassign'; assignedTo: string }
  | { action: 'snooze'; until: string }

/** Applies one change to many matches of a gestoría. Returns the number of rows updated. */
export async function bulkUpdateMatches(
  ids: string[],
  gestoriaId: string,
  change: BulkMatchChange,
): Promise<number> {
  if (ids.length === 0) return 0
  if (!sql) {
    return demoUpdate(ids, (m) => {
      if (change.action === 'status') m.status = change.status
      else if (change.action === 'reassign') m.assignedTo = change.assignedTo
      else demoSnoozed.set(m.id, change.until)
    })
  }

  const rows =
    change.action === 'status'
      ? await sql`UPDATE matches SET status = ${change.status}, updated_at = now()
                  WHERE id = ANY(${ids}::uuid[]) AND gestoria_id = ${gestoriaId} RETURNING id`
      : change.action === 'reassign'
        ? await sql`UPDATE matches SET assigned_to = ${change.assignedTo}, updated_at = now()
                    WHERE id = ANY(${ids}::uuid[]) AND gestoria_id = ${gestoriaId} RETURNING id`
        : await sql`UPDATE matches SET snoozed_until = ${change.until}::date, updated_at = now()
                    WHERE id = ANY(${ids}::uuid[]) AND gestoria_id = ${gestoriaId} RETURNING id`
  return rows.length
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

// ---------------------------------------------------------------------------
// Ayudas (BDNS subvenciones matched to clients)
// ---------------------------------------------------------------------------
// Amount and deadline come only from BDNS fields (copied by the Python
// pipeline). `deadlineVerify` is true when the date was parsed from the BOE
// extract text instead; the UI must always show it as "verificar".

export type { AidCheck, AidTier, AidVerifierVerdict, ClientAyudasFacts }

export type AidStatus = 'pendiente' | 'en_curso' | 'completada' | 'descartada'

export interface AidMatchRow {
  id: string
  clientId: string
  clientName: string
  clientCIF: string
  convocatoriaId: string
  title: string
  organo: string
  /** BDNS amount: the call's total budget, never what the client gets */
  amountDisplay: string
  deadline: string | null
  deadlineVerify: boolean
  /** For sorting only. Never render as a percentage or score. */
  fitScore: number
  fitReasons: string[]
  failedRequirements: string[]
  urlBdns: string | null
  boeCve: string | null
  boeUrl: string | null
  status: AidStatus
  assignee: string | null
  snoozedUntil: string | null
  // --- Confidence model (docs/ayudas-contract.md) ---
  tier: AidTier
  checks: AidCheck[]
  presupuestoTotalDisplay: string | null
  maxPerBeneficiaryDisplay: string | null
  maxPerBeneficiaryQuote: string | null
  verifierVerdict: AidVerifierVerdict | null
  discardReason: string | null
}

export interface AidMatchOptions {
  clientId?: string | null
  status?: AidStatus
  /** Hide completed and discarded aids */
  openOnly?: boolean
}

const isoDate = (v: unknown): string | null =>
  v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.slice(0, 10) : null

const TIER_RANK: Record<AidTier, number> = { compatible: 0, por_verificar: 1, descartada: 2 }

function sortAids(rows: AidMatchRow[]): AidMatchRow[] {
  return [...rows].sort(
    (a, b) =>
      TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
      (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') ||
      b.fitScore - a.fitScore,
  )
}

export async function fetchAidMatches(
  gestoriaId: string,
  opts: AidMatchOptions = {},
): Promise<AidMatchRow[]> {
  if (!sql) {
    const today = new Date().toISOString().slice(0, 10)
    return sortAids(
      MOCK_AIDS.filter(
        (a) =>
          (!opts.clientId || a.clientId === opts.clientId) &&
          (!opts.status || a.status === opts.status) &&
          (!opts.openOnly || a.status === 'pendiente' || a.status === 'en_curso') &&
          (a.deadline ?? '9999') >= today,
      ),
    )
  }

  const clientId = opts.clientId ?? null
  const status = opts.status ?? null
  const openOnly = opts.openOnly ?? false

  // Columns from migration 007 may be absent on an older DB: degrade to
  // tier 'por_verificar' with no checks rather than failing.
  let rows: Record<string, unknown>[]
  try {
    rows = await sql`
      SELECT
        a.id, a.client_id, cl.name AS client_name, cl.cif AS client_cif,
        a.convocatoria_id, c.titulo, c.organo_nivel2, c.organo_nivel3,
        a.amount_display, a.deadline, a.deadline_verify, a.fit_score,
        a.fit_reasons, a.failed_requirements, c.url_bdns, c.boe_cve, c.boe_url,
        a.status, a.assignee, a.snoozed_until,
        a.tier, a.checks, a.presupuesto_total_display, a.max_per_beneficiary_display,
        a.max_per_beneficiary_quote, a.verifier_verdict, a.discard_reason
      FROM aid_matches a
      JOIN convocatorias c ON c.codigo_bdns = a.convocatoria_id
      JOIN clients cl ON cl.id = a.client_id
      WHERE a.gestoria_id = ${gestoriaId}
        AND (${clientId}::uuid IS NULL OR a.client_id = ${clientId}::uuid)
        AND (${status}::text IS NULL OR a.status = ${status})
        AND (${openOnly} = false OR a.status IN ('pendiente', 'en_curso'))
        AND a.deadline >= CURRENT_DATE
      ORDER BY a.deadline ASC, a.fit_score DESC
      LIMIT 500
    `
  } catch (error) {
    console.error('[queries] fetchAidMatches (confidence columns) failed, retrying legacy query:', error)
    try {
      rows = await sql`
        SELECT
          a.id, a.client_id, cl.name AS client_name, cl.cif AS client_cif,
          a.convocatoria_id, c.titulo, c.organo_nivel2, c.organo_nivel3,
          a.amount_display, a.deadline, a.deadline_verify, a.fit_score,
          a.fit_reasons, a.failed_requirements, c.url_bdns, c.boe_cve, c.boe_url,
          a.status, a.assignee, a.snoozed_until
        FROM aid_matches a
        JOIN convocatorias c ON c.codigo_bdns = a.convocatoria_id
        JOIN clients cl ON cl.id = a.client_id
        WHERE a.gestoria_id = ${gestoriaId}
          AND (${clientId}::uuid IS NULL OR a.client_id = ${clientId}::uuid)
          AND (${status}::text IS NULL OR a.status = ${status})
          AND (${openOnly} = false OR a.status IN ('pendiente', 'en_curso'))
          AND a.deadline >= CURRENT_DATE
        ORDER BY a.deadline ASC, a.fit_score DESC
        LIMIT 500
      `
    } catch (error2) {
      console.error('[queries] fetchAidMatches failed:', error2)
      return []
    }
  }

  return sortAids(
    rows.map((r) => ({
      id: r.id as string,
      clientId: r.client_id as string,
      clientName: r.client_name as string,
      clientCIF: r.client_cif as string,
      convocatoriaId: r.convocatoria_id as string,
      title: r.titulo as string,
      organo: ([r.organo_nivel3, r.organo_nivel2].filter(Boolean)[0] as string | undefined) ?? '',
      amountDisplay: (r.amount_display as string | null) ?? 'Importe no indicado',
      deadline: isoDate(r.deadline),
      deadlineVerify: Boolean(r.deadline_verify),
      fitScore: Number(r.fit_score ?? 0),
      fitReasons: (r.fit_reasons as string[] | null) ?? [],
      failedRequirements: (r.failed_requirements as string[] | null) ?? [],
      urlBdns: (r.url_bdns as string | null) ?? null,
      boeCve: (r.boe_cve as string | null) ?? null,
      boeUrl: (r.boe_url as string | null) ?? null,
      status: ((r.status as AidStatus | null) ?? 'pendiente'),
      assignee: (r.assignee as string | null) ?? null,
      snoozedUntil: isoDate(r.snoozed_until),
      tier: normalizeTier(r.tier),
      checks: normalizeChecks(r.checks),
      presupuestoTotalDisplay: (r.presupuesto_total_display as string | null) ?? null,
      maxPerBeneficiaryDisplay: (r.max_per_beneficiary_display as string | null) ?? null,
      maxPerBeneficiaryQuote: (r.max_per_beneficiary_quote as string | null) ?? null,
      verifierVerdict: normalizeVerdict(r.verifier_verdict),
      discardReason: (r.discard_reason as string | null) ?? null,
    })),
  )
}

/** Open aid count per client id (not discarded by the pipeline), for the badge on client cards. */
export async function fetchAidCountsByClient(gestoriaId: string): Promise<Record<string, number>> {
  if (!sql) {
    const out: Record<string, number> = {}
    for (const a of MOCK_AIDS) {
      if ((a.status === 'pendiente' || a.status === 'en_curso') && a.tier !== 'descartada') {
        out[a.clientId] = (out[a.clientId] ?? 0) + 1
      }
    }
    return out
  }
  try {
    let rows: Record<string, unknown>[]
    try {
      rows = await sql`
        SELECT client_id, COUNT(*)::int AS n
        FROM aid_matches
        WHERE gestoria_id = ${gestoriaId}
          AND status IN ('pendiente', 'en_curso')
          AND tier <> 'descartada'
          AND deadline >= CURRENT_DATE
        GROUP BY client_id
      `
    } catch {
      rows = await sql`
        SELECT client_id, COUNT(*)::int AS n
        FROM aid_matches
        WHERE gestoria_id = ${gestoriaId}
          AND status IN ('pendiente', 'en_curso')
          AND deadline >= CURRENT_DATE
        GROUP BY client_id
      `
    }
    return Object.fromEntries(rows.map((r) => [r.client_id as string, r.n as number]))
  } catch (error) {
    console.error('[queries] fetchAidCountsByClient failed:', error)
    return {}
  }
}

export interface AidMatchChange {
  status?: AidStatus
  assignee?: string | null
  snoozedUntil?: string | null
  /** Required by the route when status becomes 'descartada'; cleared for any other status. */
  discardReason?: DiscardReason | null
}

/** Updates team-owned fields of one aid match. Returns false if not found. */
export async function updateAidMatch(
  id: string,
  gestoriaId: string,
  change: AidMatchChange,
): Promise<boolean> {
  // Leaving 'descartada' clears the reason.
  const reasonTouched = change.discardReason !== undefined || (change.status !== undefined && change.status !== 'descartada')
  const reason = change.status !== undefined && change.status !== 'descartada' ? null : (change.discardReason ?? null)

  if (!sql) {
    const a = MOCK_AIDS.find((x) => x.id === id)
    if (!a) return false
    if (change.status !== undefined) a.status = change.status
    if (change.assignee !== undefined) a.assignee = change.assignee
    if (change.snoozedUntil !== undefined) a.snoozedUntil = change.snoozedUntil
    if (reasonTouched) a.discardReason = reason
    return true
  }

  try {
    const rows = await sql`
      UPDATE aid_matches SET
        status = COALESCE(${change.status ?? null}::text, status),
        assignee = CASE WHEN ${change.assignee !== undefined} THEN ${change.assignee ?? null}::text ELSE assignee END,
        snoozed_until = CASE WHEN ${change.snoozedUntil !== undefined} THEN ${change.snoozedUntil ?? null}::date ELSE snoozed_until END,
        discard_reason = CASE WHEN ${reasonTouched} THEN ${reason}::text ELSE discard_reason END,
        updated_at = now()
      WHERE id = ${id} AND gestoria_id = ${gestoriaId}
      RETURNING id
    `
    return rows.length > 0
  } catch (error) {
    // discard_reason column missing (migration 007 not applied): save everything else.
    console.error('[queries] updateAidMatch with discard_reason failed, retrying without it:', error)
    const rows = await sql`
      UPDATE aid_matches SET
        status = COALESCE(${change.status ?? null}::text, status),
        assignee = CASE WHEN ${change.assignee !== undefined} THEN ${change.assignee ?? null}::text ELSE assignee END,
        snoozed_until = CASE WHEN ${change.snoozedUntil !== undefined} THEN ${change.snoozedUntil ?? null}::date ELSE snoozed_until END,
        updated_at = now()
      WHERE id = ${id} AND gestoria_id = ${gestoriaId}
      RETURNING id
    `
    return rows.length > 0
  }
}
