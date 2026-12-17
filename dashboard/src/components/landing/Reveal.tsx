'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Fades its child in once, with a small upward drift, when it enters the viewport.
 * Content is visible by default (no JS, reduced motion): the hidden state is only
 * applied after mount, and only when motion is allowed.
 */
export default function Reveal({ children, delayMs = 0, className = '' }: { children: ReactNode; delayMs?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    el.style.setProperty('--lp-reveal-delay', `${delayMs}ms`)
    el.dataset.reveal = 'hidden'
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = 'shown'
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [delayMs])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
