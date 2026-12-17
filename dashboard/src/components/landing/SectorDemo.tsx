'use client'

import { useState } from 'react'
import { DEMO_STAMP, SECTORS } from './demo-data'

export default function SectorDemo() {
  const [id, setId] = useState(SECTORS[0].id)
  const sector = SECTORS.find((s) => s.id === id) ?? SECTORS[0]

  return (
    <section id="pruebalo" className="lp-section" aria-labelledby="lp-demo-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Pruébalo</p>
        <h2 id="lp-demo-title" className="lp-h2">Pruébalo con tu sector.</h2>
        <p className="lp-lede">Elige uno y mira la mañana que tendría una gestoría como la tuya. Sin registro.</p>

        <div className="lp-demo-tabs" role="group" aria-label="Sector">
          {SECTORS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="lp-demo-tab"
              aria-pressed={s.id === id}
              onClick={() => setId(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div key={sector.id} className="lp-demo-sheet" aria-live="polite">
          <p className="lp-demo-stamp">{DEMO_STAMP} · Datos de ejemplo</p>

          <ul className="lp-demo-matches">
            {sector.matches.map((m) => (
              <li key={m.norma + m.client} className="lp-demo-match">
                <div>
                  <p className="lp-demo-client">{m.client}</p>
                  <p className="lp-demo-norma">{m.norma}</p>
                  <p className="lp-demo-why">{m.why}</p>
                </div>
                <p className={m.urgent ? 'lp-demo-plazo lp-demo-urgent' : 'lp-demo-plazo'}>{m.plazo}</p>
              </li>
            ))}
          </ul>

          <div className="lp-demo-letter">
            <p className="lp-demo-label">Borrador de aviso · pendiente de tu aprobación</p>
            <p className="lp-demo-subject">{sector.letter.subject}</p>
            <p className="lp-demo-to">Para: {sector.letter.to}</p>
            {sector.letter.body.map((p) => (
              <p key={p} className="lp-demo-p">{p}</p>
            ))}
          </div>

          {sector.aid && (
            <div className="lp-demo-aid">
              <p className="lp-demo-label">Ayuda encontrada · {sector.aid.client}</p>
              <p className="lp-demo-subject">{sector.aid.title}</p>
              <p className="lp-demo-why">{sector.aid.organo}</p>
              <p className="lp-demo-why">{sector.aid.budget} · {sector.aid.plazo}</p>
              <p className="lp-demo-p">{sector.aid.note}</p>
            </div>
          )}

          <p className="lp-demo-foot">
            Clientes y normas de ejemplo, basados en el panel de demostración. No son disposiciones reales.
          </p>
        </div>
      </div>
    </section>
  )
}
