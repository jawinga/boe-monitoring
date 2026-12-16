export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'info'
