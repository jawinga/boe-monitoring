// Canonical boe.es page for a disposición, built from its BOE identifier
// (e.g. "BOE-A-2026-3421"). Returns null when the identifier is missing.
export function boeUrl(boeRef: string): string | null {
  const id = boeRef.trim()
  if (!id) return null
  return `https://www.boe.es/diario_boe/txt.php?id=${encodeURIComponent(id)}`
}
