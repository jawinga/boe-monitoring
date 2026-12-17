'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Wraps the three-step list. Once it scrolls into view it flips data-flow to "shown":
 * the thread line draws down, and each number, shape and line of text arrives in order.
 * Static by default (no JS, reduced motion); the hidden state is only set after mount.
 */
export default function StepsFlow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    el.dataset.flow = 'hidden'
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.flow = 'shown'
          io.disconnect()
        }
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <ol ref={ref} className="lp-steps">
      {children}
    </ol>
  )
}
