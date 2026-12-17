'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

const BAND_PX = 120 // height of the strip at the bottom of the viewport the pill occupies

/**
 * Mobile sticky CTA. It steps aside (fades out) while any product caption is inside the
 * bottom band of the viewport, so the pill never covers caption text at any scroll position.
 */
export default function StickyPill({ href, label }: { href: string; label: string }) {
  const [hidden, setHidden] = useState(false)
  const inBand = useRef(new Set<Element>())

  useEffect(() => {
    const captions = document.querySelectorAll('.lp-caption')
    if (!captions.length) return
    const observe = () => {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) inBand.current.add(e.target)
            else inBand.current.delete(e.target)
          }
          setHidden(inBand.current.size > 0)
        },
        { rootMargin: `-${Math.max(0, window.innerHeight - BAND_PX)}px 0px 0px 0px` },
      )
      captions.forEach((c) => io.observe(c))
      return io
    }
    let io = observe()
    const onResize = () => {
      io.disconnect()
      inBand.current.clear()
      io = observe()
    }
    window.addEventListener('resize', onResize)
    return () => {
      io.disconnect()
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <div className="lp-pill-wrap" data-hidden={hidden || undefined}>
      <Link href={href} className="lp-btn lp-btn-primary lp-pill" tabIndex={hidden ? -1 : undefined}>
        {label}
      </Link>
    </div>
  )
}
