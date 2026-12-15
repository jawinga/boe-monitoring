// Per-client colour coding: every client gets one stable warm tint, derived
// from its CIF, used for the initials avatar everywhere the client appears.

const TINTS = [
  { bg: '#F6DDD0', fg: '#8F3D20' }, // terracotta
  { bg: '#D3EAE5', fg: '#17554D' }, // teal
  { bg: '#F6E5B8', fg: '#7A5410' }, // ochre
  { bg: '#E0E8CF', fg: '#47591F' }, // sage
  { bg: '#EBD7E6', fg: '#6B3A63' }, // plum
  { bg: '#D6E4F0', fg: '#2F5677' }, // sky
  { bg: '#F6D5DA', fg: '#8A3043' }, // rose
  { bg: '#E9DCC8', fg: '#5E4630' }, // clay
] as const

export function tintFor(key: string) {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return TINTS[h % TINTS.length]
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

const SIZES = {
  sm: 'h-9 w-9 text-sm',
  md: 'h-12 w-12 text-base',
  lg: 'h-16 w-16 text-xl',
} as const

export default function ClientAvatar({
  name,
  colorKey,
  size = 'md',
}: {
  name: string
  /** Usually the CIF; falls back to the name. */
  colorKey?: string
  size?: keyof typeof SIZES
}) {
  const tint = tintFor(colorKey || name)
  return (
    <span
      aria-hidden="true"
      className={`inline-flex flex-shrink-0 select-none items-center justify-center rounded-full font-extrabold ${SIZES[size]}`}
      style={{ backgroundColor: tint.bg, color: tint.fg }}
    >
      {initialsOf(name)}
    </span>
  )
}
