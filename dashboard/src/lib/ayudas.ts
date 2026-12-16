// Shared (client + server safe) types and helpers for the ayudas UI.
// Mirrors matching/models.py (see docs/ayudas-contract.md). Keep in sync.

export type AidTier = 'compatible' | 'por_verificar' | 'descartada'
export type CheckStatus = 'cumple' | 'no_cumple' | 'desconocido'
export type CheckSource = 'bdns' | 'bases' | 'perfil'
export type VerifierVerdictLabel = 'confirma' | 'duda' | 'rechaza'

export interface AidCheck {
  key: string
  kind: string
  /** Plain Spanish description of the requirement */
  label: string
  status: CheckStatus
  source: CheckSource
  /** Verbatim excerpt of the bases; always present for source 'bases' */
  evidenceQuote: string | null
  /** What we know about the client, e.g. "2,3 M€" */
  clientValue: string | null
  /** clients.metadata key to ask for when status is 'desconocido' */
  needsClientField: string | null
}

export interface AidVerifierVerdict {
  verdict: VerifierVerdictLabel
  reasons: string[]
  contradictedCheckKeys: string[]
  missingInfo: string[]
  model: string | null
}

export const DISCARD_REASONS = [
  { value: 'ya_lo_conocia', label: 'Ya lo conocía' },
  { value: 'no_cumple_requisito', label: 'No cumple un requisito' },
  { value: 'cliente_no_interesado', label: 'Cliente no interesado' },
  { value: 'dato_incorrecto', label: 'Dato incorrecto' },
  { value: 'otro', label: 'Otro' },
] as const
export type DiscardReason = (typeof DISCARD_REASONS)[number]['value']
export const DISCARD_REASON_VALUES = DISCARD_REASONS.map((r) => r.value) as readonly DiscardReason[]

// ---------------------------------------------------------------------------
// Client facts used to check aid requirements (stored in clients.metadata)
// ---------------------------------------------------------------------------

export const TAMANOS_PYME = ['micro', 'pequena', 'mediana', 'grande'] as const
export type TamanoPyme = (typeof TAMANOS_PYME)[number]

export const TAMANO_LABELS: Record<TamanoPyme, string> = {
  micro: 'Microempresa',
  pequena: 'Pequeña',
  mediana: 'Mediana',
  grande: 'Grande',
}

export interface ClientAyudasFacts {
  facturacionAnual: number | null
  fechaConstitucion: string | null
  tamanoPyme: TamanoPyme | null
  deMinimisUsadoEur: number | null
  /** null = no lo sé */
  alCorrienteAeatSs: boolean | null
}

export const EMPTY_AYUDAS_FACTS: ClientAyudasFacts = {
  facturacionAnual: null,
  fechaConstitucion: null,
  tamanoPyme: null,
  deMinimisUsadoEur: null,
  alCorrienteAeatSs: null,
}

/** clients.metadata keys, in the same order as the form. */
export const AYUDAS_FIELD_KEYS = [
  'facturacion_anual',
  'fecha_constitucion',
  'tamano_pyme',
  'de_minimis_usado_eur',
  'al_corriente_aeat_ss',
] as const
export type AyudasFieldKey = (typeof AYUDAS_FIELD_KEYS)[number]

export const AYUDAS_FIELD_LABELS: Record<AyudasFieldKey, string> = {
  facturacion_anual: 'Facturación anual',
  fecha_constitucion: 'Fecha de constitución',
  tamano_pyme: 'Tamaño de empresa',
  de_minimis_usado_eur: 'De minimis usado en 3 años',
  al_corriente_aeat_ss: 'Al corriente con AEAT y Seguridad Social',
}

export function isAyudasFieldKey(v: unknown): v is AyudasFieldKey {
  return typeof v === 'string' && (AYUDAS_FIELD_KEYS as readonly string[]).includes(v)
}

export function ayudasFactsFromMetadata(meta: unknown): ClientAyudasFacts {
  let m: Record<string, unknown> = {}
  if (typeof meta === 'string') {
    try {
      const p = JSON.parse(meta)
      if (p && typeof p === 'object') m = p as Record<string, unknown>
    } catch {
      /* ignore */
    }
  } else if (meta && typeof meta === 'object') {
    m = meta as Record<string, unknown>
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
  const tam = (TAMANOS_PYME as readonly unknown[]).includes(m.tamano_pyme) ? (m.tamano_pyme as TamanoPyme) : null
  const fecha =
    typeof m.fecha_constitucion === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha_constitucion)
      ? m.fecha_constitucion
      : null
  return {
    facturacionAnual: num(m.facturacion_anual),
    fechaConstitucion: fecha,
    tamanoPyme: tam,
    deMinimisUsadoEur: num(m.de_minimis_usado_eur),
    alCorrienteAeatSs: typeof m.al_corriente_aeat_ss === 'boolean' ? m.al_corriente_aeat_ss : null,
  }
}

/** Facts → clients.metadata keys. Null facts are omitted (callers remove them from the stored JSON). */
export function ayudasFactsToMetadata(f: ClientAyudasFacts): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (f.facturacionAnual !== null) out.facturacion_anual = f.facturacionAnual
  if (f.fechaConstitucion !== null) out.fecha_constitucion = f.fechaConstitucion
  if (f.tamanoPyme !== null) out.tamano_pyme = f.tamanoPyme
  if (f.deMinimisUsadoEur !== null) out.de_minimis_usado_eur = f.deMinimisUsadoEur
  if (f.alCorrienteAeatSs !== null) out.al_corriente_aeat_ss = f.alCorrienteAeatSs
  return out
}

/** How many of the 5 ayudas facts are filled (0-5). */
export function ayudasCompleteness(f: ClientAyudasFacts | undefined): number {
  if (!f) return 0
  return Object.keys(ayudasFactsToMetadata(f)).length
}

/** Validates the `ayudas` object of a client request body. Returns null when invalid. */
export function parseAyudasFacts(raw: unknown): ClientAyudasFacts | null {
  if (!raw || typeof raw !== 'object') return null
  const b = raw as Record<string, unknown>
  const num = (v: unknown): number | null | undefined => {
    if (v === null || v === undefined || v === '') return null
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e13 ? v : undefined
  }
  const fa = num(b.facturacionAnual)
  const dm = num(b.deMinimisUsadoEur)
  if (fa === undefined || dm === undefined) return null
  let fecha: string | null = null
  if (b.fechaConstitucion !== null && b.fechaConstitucion !== undefined && b.fechaConstitucion !== '') {
    if (typeof b.fechaConstitucion !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.fechaConstitucion)) return null
    if (Number.isNaN(Date.parse(b.fechaConstitucion))) return null
    fecha = b.fechaConstitucion
  }
  let tam: TamanoPyme | null = null
  if (b.tamanoPyme !== null && b.tamanoPyme !== undefined && b.tamanoPyme !== '') {
    if (!(TAMANOS_PYME as readonly unknown[]).includes(b.tamanoPyme)) return null
    tam = b.tamanoPyme as TamanoPyme
  }
  let aeat: boolean | null = null
  if (b.alCorrienteAeatSs !== null && b.alCorrienteAeatSs !== undefined) {
    if (typeof b.alCorrienteAeatSs !== 'boolean') return null
    aeat = b.alCorrienteAeatSs
  }
  return { facturacionAnual: fa, fechaConstitucion: fecha, tamanoPyme: tam, deMinimisUsadoEur: dm, alCorrienteAeatSs: aeat }
}

// ---------------------------------------------------------------------------
// Normalisers for JSONB coming from aid_matches (snake_case, possibly junk)
// ---------------------------------------------------------------------------

function asObject(v: unknown): unknown {
  if (typeof v === 'string') {
    try {
      return JSON.parse(v)
    } catch {
      return null
    }
  }
  return v
}

const optStr = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

export function normalizeChecks(raw: unknown): AidCheck[] {
  const arr = asObject(raw)
  if (!Array.isArray(arr)) return []
  const out: AidCheck[] = []
  for (const c of arr) {
    if (!c || typeof c !== 'object') continue
    const o = c as Record<string, unknown>
    if (typeof o.label !== 'string') continue
    const status: CheckStatus =
      o.status === 'cumple' || o.status === 'no_cumple' ? o.status : 'desconocido' // anything odd is "por verificar"
    const source: CheckSource = o.source === 'bdns' || o.source === 'bases' ? o.source : 'perfil'
    out.push({
      key: typeof o.key === 'string' ? o.key : `check-${out.length}`,
      kind: typeof o.kind === 'string' ? o.kind : 'otro',
      label: o.label,
      status,
      source,
      evidenceQuote: optStr(o.evidence_quote),
      clientValue: optStr(o.client_value),
      needsClientField: optStr(o.needs_client_field),
    })
  }
  return out
}

export function normalizeVerdict(raw: unknown): AidVerifierVerdict | null {
  const o = asObject(raw)
  if (!o || typeof o !== 'object') return null
  const v = o as Record<string, unknown>
  if (v.verdict !== 'confirma' && v.verdict !== 'duda' && v.verdict !== 'rechaza') return null
  const strs = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])
  return {
    verdict: v.verdict,
    reasons: strs(v.reasons),
    contradictedCheckKeys: strs(v.contradicted_check_keys),
    missingInfo: strs(v.missing_info),
    model: optStr(v.model),
  }
}

export function normalizeTier(v: unknown): AidTier {
  return v === 'compatible' || v === 'descartada' ? v : 'por_verificar'
}
