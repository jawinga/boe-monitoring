/** Three small hand-drawn-feeling shapes, one per step. Decorative, no text. */
const common = {
  viewBox: '0 0 56 56',
  width: 56,
  height: 56,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

export function SunShape() {
  return (
    <svg {...common} className="lp-shape lp-shape-sun">
      <defs>
        <clipPath id="lp-sun-clip"><rect x="0" y="0" width="56" height="39" /></clipPath>
      </defs>
      <g clipPath="url(#lp-sun-clip)">
        <g className="lp-sun-rise">
          <path d="M16 40 C16 29.5 21.5 23.5 28.2 23.4 C35 23.5 40.2 29.6 40 40" />
          <path d="M28 14.5 L28.3 18.5 M15.5 20 L18.4 22.8 M40.6 19.8 L37.8 22.7" />
          <path d="M23 33 Q25.2 35 27.4 33 M29.6 33 Q31.8 35 34 33" strokeWidth="1.2" />
        </g>
      </g>
      <path d="M6 40.2 C16 39.4 22 41 30 40.2 C38 39.4 44 40.8 50 40" />
      <path d="M14 46 C21 45.4 27 46.6 33 46" strokeWidth="1" opacity="0.5" />
    </svg>
  )
}

export function CirclesShape() {
  return (
    <svg {...common} className="lp-shape lp-shape-circles">
      <circle className="lp-circle-a" cx="22" cy="28" r="12.5" fill="currentColor" fillOpacity="0.07" />
      <circle className="lp-circle-b" cx="34.5" cy="28.4" r="12" fill="currentColor" fillOpacity="0.07" />
    </svg>
  )
}

export function StampShape() {
  return (
    <svg {...common} className="lp-shape lp-shape-stamp">
      <path d="M10 46.5 C20 45.8 32 47 46 46.2" strokeWidth="1" opacity="0.5" />
      <g className="lp-stamp-drop">
        <path d="M20 13 C20 9.5 36 9.5 36 13 L35 21 L21 21 Z" />
        <path d="M14.5 21.2 C22 20.6 34 21.8 41.5 21" />
        <path d="M15.5 21.2 L15.8 31.5 C24 32.2 33 32 40.2 31.4 L40.5 21.2" />
        <path className="lp-stamp-check" d="M22 26.3 L26.6 29.4 L34 23.6" stroke="var(--ds-accent)" strokeWidth="1.8" />
      </g>
    </svg>
  )
}
