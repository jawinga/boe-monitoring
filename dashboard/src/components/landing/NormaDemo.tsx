'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CLIENTS, DEMO_STAMP, NORMAS } from './norma-demo-data'

type Phase = 'idle' | 'reading' | 'done'

const STEP_MS = 420
const START_DELAY_MS = 500

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * One norma is read against a small sample cartera: the affected clients light up with
 * the reason, the rest fade with theirs. Server render (and reduced motion) is the final,
 * static state; with motion allowed the reading plays once when the section scrolls into view.
 */
export default function NormaDemo() {
  const [normaIdx, setNormaIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('done')
  const [scan, setScan] = useState(CLIENTS.length)
  const rootRef = useRef<HTMLElement>(null)
  const timers = useRef<number[]>([])

  const norma = NORMAS[normaIdx]
  const affected = CLIENTS.filter((c) => norma.verdicts[c.id]?.affected)
  const n = affected.length

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  const play = useCallback(() => {
    clearTimers()
    if (reducedMotion()) {
      setScan(CLIENTS.length)
      setPhase('done')
      return
    }
    setPhase('reading')
    setScan(0)
    for (let i = 1; i <= CLIENTS.length; i++) {
      timers.current.push(window.setTimeout(() => setScan(i), START_DELAY_MS + i * STEP_MS))
    }
    timers.current.push(
      window.setTimeout(() => setPhase('done'), START_DELAY_MS + CLIENTS.length * STEP_MS + 200),
    )
  }, [])

  // Reset to the unread state on mount, then play once when the section is in view.
  useEffect(() => {
    const el = rootRef.current
    if (!el || reducedMotion() || !('IntersectionObserver' in window)) return
    setPhase('idle')
    setScan(0)
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          play()
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimers()
    }
  }, [play])

  const nextNorma = () => {
    setNormaIdx((i) => (i + 1) % NORMAS.length)
    play()
  }

  return (
    <section id="pruebalo" ref={rootRef} className="lp-section" aria-labelledby="lp-nd-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Pruébalo</p>
        <h2 id="lp-nd-title" className="lp-h2">Una norma. Tus clientes. Quién se entera.</h2>
        <p className="lp-lede">
          La Mesa lee cada norma contra la ficha de cada cliente: sector, provincia, convenio, plantilla. Solo
          llega carta a quien le toca.
        </p>

        <div className="lp-nd" data-phase={phase}>
          <article className="lp-nd-norma" key={norma.id} aria-live="polite">
            <p className="lp-nd-stamp">
              {norma.boeId ? (
                <a href={`https://www.boe.es/diario_boe/txt.php?id=${norma.boeId}`}>{norma.boeId}</a>
              ) : (
                'Norma de ejemplo'
              )}{' '}
              · {DEMO_STAMP}
            </p>
            <h3 className="lp-nd-title">{norma.title}</h3>
            <p className="lp-nd-scope">{norma.scope}</p>
          </article>

          <div className="lp-nd-thread" aria-hidden="true">
            <span />
          </div>

          <ul className="lp-nd-clients" aria-label="Cartera de ejemplo">
            {CLIENTS.map((c, i) => {
              const v = norma.verdicts[c.id]
              const read = i < scan
              const state = !read ? (i === scan && phase === 'reading' ? 'scanning' : 'unread') : v.affected ? 'hit' : 'miss'
              return (
                <li key={c.id} className="lp-nd-client" data-state={state}>
                  <p className="lp-nd-name">{c.name}</p>
                  <p className="lp-nd-facts">{c.facts}</p>
                  <p className="lp-nd-verdict" aria-hidden={!read}>
                    <span className="lp-nd-mark" aria-hidden="true" />
                    <span>
                      <span className="lp-sr">{v.affected ? 'Le afecta: ' : 'No le afecta: '}</span>
                      {v.reason}
                    </span>
                  </p>
                </li>
              )
            })}
          </ul>

          <div className="lp-nd-result">
            <p className="lp-nd-count">
              {n} de {CLIENTS.length} clientes.{' '}
              <span>
                {n === 1 ? '1 carta lista' : `${n} cartas listas`}, <em>{norma.plazo}</em>.
              </span>
            </p>
            <p className="lp-nd-rest">
              {CLIENTS.length - n === 0
                ? 'Esta vez, todos.'
                : CLIENTS.length - n === 1
                  ? 'El otro no recibe nada. Ni un aviso de más.'
                  : `Los otros ${CLIENTS.length - n} no reciben nada. Ni un aviso de más.`}
            </p>
            <div className="lp-nd-actions">
              <button type="button" className="lp-btn lp-btn-primary" onClick={nextNorma}>
                Otra norma
              </button>
              <button type="button" className="lp-btn lp-btn-ghost" onClick={play}>
                Leer otra vez
              </button>
              <span className="lp-nd-index" aria-hidden="true">
                {normaIdx + 1} / {NORMAS.length}
              </span>
            </div>
          </div>
        </div>

        <p className="lp-mono-line">Datos de ejemplo · Clientes y normas ilustrativos, sin referencia al BOE</p>
      </div>
    </section>
  )
}
