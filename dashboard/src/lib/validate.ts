/**
 * Input validation utilities for API routes.
 *
 * Every API route that accepts user input (query params, body fields) should
 * validate through these helpers before passing values to database queries.
 */

// ---------------------------------------------------------------------------
// UUID validation
// ---------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Returns `true` if `value` is a valid UUID v4 string.
 */
export function isValidUUID(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

/**
 * Parse and validate a UUID from a query parameter.
 * Returns the sanitised UUID string or `null` if invalid.
 */
export function parseUUID(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  return UUID_RE.test(trimmed) ? trimmed : null
}

// ---------------------------------------------------------------------------
// Date validation (ISO 8601 date: YYYY-MM-DD)
// ---------------------------------------------------------------------------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Returns `true` if `value` is a valid YYYY-MM-DD date string
 * that represents a real calendar date.
 */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false
  const d = new Date(value + 'T00:00:00Z')
  return !isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

/**
 * Parse and validate a date string from a query parameter.
 * Returns the validated YYYY-MM-DD string or `null`.
 */
export function parseDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return isValidDate(trimmed) ? trimmed : null
}

// ---------------------------------------------------------------------------
// Enum validation
// ---------------------------------------------------------------------------

/**
 * Validate that a value is one of the allowed enum members.
 *
 * @example
 * const status = parseEnum(searchParams.get('status'), MATCH_STATUSES)
 */
export function parseEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim() as T
  return allowed.includes(trimmed) ? trimmed : null
}

// ---------------------------------------------------------------------------
// Match-domain enums
// ---------------------------------------------------------------------------

export const MATCH_STATUSES = ['pendiente', 'en_curso', 'completada', 'descartada'] as const
export type MatchStatus = (typeof MATCH_STATUSES)[number]

export { DISCARD_REASON_VALUES } from './ayudas'

export const PRIORITIES = ['alta', 'media', 'baja', 'informativa'] as const
export type Priority = (typeof PRIORITIES)[number]

export const BOE_SECTIONS = ['I', 'II', 'III', 'IV', 'V'] as const
export type BoeSection = (typeof BOE_SECTIONS)[number]

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

const MAX_PAGE_SIZE = 100
const DEFAULT_PAGE_SIZE = 50

/**
 * Parse pagination parameters from query string values.
 * Enforces sensible defaults and upper bounds to prevent abuse.
 */
export function parsePagination(
  pageParam: unknown,
  limitParam: unknown,
): { offset: number; limit: number } {
  const page = Math.max(1, parseInt(String(pageParam || '1'), 10) || 1)
  let limit = parseInt(String(limitParam || String(DEFAULT_PAGE_SIZE)), 10) || DEFAULT_PAGE_SIZE
  limit = Math.min(Math.max(1, limit), MAX_PAGE_SIZE)
  return { offset: (page - 1) * limit, limit }
}

// ---------------------------------------------------------------------------
// Generic string sanitisation
// ---------------------------------------------------------------------------

/**
 * Sanitise a free-text search string: trim, limit length, strip control chars.
 * Returns `null` if the result is empty.
 */
export function sanitizeSearchTerm(value: unknown, maxLength = 200): string | null {
  if (typeof value !== 'string') return null
  // Remove control characters except normal whitespace
  const cleaned = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim()
  if (cleaned.length === 0) return null
  return cleaned.slice(0, maxLength)
}

// ---------------------------------------------------------------------------
// API error response helpers
// ---------------------------------------------------------------------------

/**
 * Build a standard JSON error response for API routes.
 */
export function apiError(message: string, status: number): Response {
  return Response.json({ error: message }, { status })
}

/**
 * Build a 400 Bad Request response.
 */
export function badRequest(message = 'Bad request'): Response {
  return apiError(message, 400)
}

/**
 * Build a 404 Not Found response.
 */
export function notFound(message = 'Not found'): Response {
  return apiError(message, 404)
}
