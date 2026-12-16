import type { ClientMatch } from '@/lib/mock-data'

export interface MatchPageResponse {
  items: ClientMatch[]
  total: number
  counts: { pendiente: number; en_curso: number; completada: number; descartada: number; overdue: number }
}

const PAGE_SIZE = 100 // server-side maximum
const MAX_PAGES = 50

export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`)
  }
}

export async function fetchMatchPage(params: URLSearchParams, signal?: AbortSignal): Promise<MatchPageResponse> {
  const res = await fetch(`/api/matches?${params.toString()}`, { signal })
  if (!res.ok) throw new HttpError(res.status)
  const data = await res.json()
  if (!data || !Array.isArray(data.items)) throw new Error('Respuesta inesperada')
  return data as MatchPageResponse
}

/** Loads every page of /api/matches (the API caps each page at 100 items). */
export async function fetchAllMatches(): Promise<ClientMatch[]> {
  const all: ClientMatch[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await fetchMatchPage(new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) }))
    all.push(...data.items)
    if (all.length >= data.total || data.items.length < PAGE_SIZE) break
  }
  return all
}
