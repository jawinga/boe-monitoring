import data from './cnae-data.json'

export interface CnaeEntry {
  code: string
  title: string
}

/** CNAE-2025 four-digit classes, generated from public/cnae-nodes.xml (RD 10/2025). */
export const CNAE_LIST: CnaeEntry[] = data as CnaeEntry[]

const BY_CODE = new Map(CNAE_LIST.map((e) => [e.code, e]))

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function cnaeTitle(code: string): string | null {
  return BY_CODE.get(code)?.title ?? null
}

export function isKnownCnae(code: string): boolean {
  return BY_CODE.has(code)
}

/** Accepts "56.11", "5611" or "56 11" and returns "5611"; null if not 4 digits. */
export function normalizeCnae(raw: string): string | null {
  const digits = raw.replace(/[.\s-]/g, '')
  return /^\d{4}$/.test(digits) ? digits : null
}

export function searchCnae(query: string, limit = 8): CnaeEntry[] {
  const q = fold(query.trim())
  if (!q) return []
  const codeQuery = q.replace(/[.\s]/g, '')
  const words = q.split(/\s+/)
  const scored: { e: CnaeEntry; score: number }[] = []
  for (const e of CNAE_LIST) {
    const title = fold(e.title)
    let score = 0
    if (/^\d+$/.test(codeQuery) && e.code.startsWith(codeQuery)) score = 3
    else if (words.every((w) => title.includes(w))) score = title.startsWith(q) ? 2 : 1
    if (score) scored.push({ e, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.e.code.localeCompare(b.e.code)).slice(0, limit).map((s) => s.e)
}
