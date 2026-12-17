'use client'

import { useEffect, useRef, type ReactNode } from 'react'

type Step = { n: string; title: string; lead: string }

/* Small decorative shapes. Pure SVG, no text; motion lives in landing.css. */
function Sun() {
  return (
    <svg viewBox="0 0 48 48" className="lp-shape" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="lp-sky"><rect x="0" y="0" width="48" height="34" /></clipPath>
      </defs>
      <g clipPath="url(#lp-sky)">
        <circle className="lp-sun" cx="24" cy="34" r="9" />
      </g>
      <line x1="6" y1="34" x2="42" y2="34" className="lp-shape-line" />
    </svg>
  )
}

function Overlap() {
  return (
    <svg viewBox="0 0 48 48" className="lp-shape" aria-hidden="true" focusable="false">
      <circle className="lp-ring-a" cx="17" cy="24" r="10" />
      <circle className="lp-ring-b" cx="31" cy="24" r="10" />
    </svg>
  )
}

function Stamp() {
  return (
    <svg viewBox="0 0 48 48" className="lp-shape" aria-hidden="true" focusable="false">
      <g className="lp-stamp">
        <circle cx="24" cy="24" r="14" className="lp-stamp-ring" />
        <path d="M17.5 24.5 L22 29 L30.5 19" className="lp-stamp-check" />
      </g>
    </svg>
  )
}

const SHAPES: ReactNode[] = [<Sun key="s" />, <Overlap key="o" />, <Stamp key="t" />]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * The three steps joined by a line that draws itself as the section scrolls in.
 * Without JS or under prefers-reduced-motion nothing is hidden or animated:
 * line drawn, circles filled, shapes at rest.
 */
export default function StepsFlow({ steps }: { steps: readonly Step[] }) {
  const root = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const ol = root.current
    if (!ol) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const items = Array.from(ol.querySelectorAll<HTMLElement>('.lp-flow-step'))
    const dots = items.map((li) => li.querySelector<HTMLElement>('.lp-flow-dot')!)
    const segs = Array.from(ol.querySelectorAll<HTMLElement>('.lp-flow-seg'))
    const progress = segs.map(() => 0)
    ol.dataset.motion = 'on'

    let raf = 0
    const update = () => {
      raf = 0
      const anchor = window.innerHeight * 0.7
      const centers = dots.map((d) => {
        const r = d.getBoundingClientRect()
        return r.top + r.height / 2
      })
      items.forEach((li, i) => {
        if (anchor >= centers[i]) li.dataset.reached = '1'
      })
      segs.forEach((seg, i) => {
        const span = centers[i + 1] - centers[i]
        const p = Math.max(progress[i], span > 0 ? clamp01((anchor - centers[i]) / span) : 0)
        progress[i] = p
        seg.style.setProperty('--p', p.toFixed(3))
        seg.dataset.live = p > 0 && p < 1 ? '1' : '0'
      })
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (raf) cancelAnimationFrame(raf)
      delete ol.dataset.motion
    }
  }, [])

  return (
    <ol ref={root} className="lp-flow">
      {steps.map((s, i) => (
        <li key={s.n} className="lp-flow-step">
          {i < steps.length - 1 && (
            <span className="lp-flow-seg" aria-hidden="true">
              <span className="lp-flow-fill" />
              <span className="lp-flow-tip" />
            </span>
          )}
          <span className="lp-flow-dot" aria-hidden="true">{s.n}</span>
          <div className="lp-flow-text">
            <h3 className="lp-h3">{s.title}</h3>
            <p className="lp-step-lead">{s.lead}</p>
          </div>
          <span className="lp-flow-shape" aria-hidden="true">{SHAPES[i]}</span>
        </li>
      ))}
    </ol>
  )
}
