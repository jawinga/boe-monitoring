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
          <p className="lp-demo-summary">{sector.summary}</p>
          <div className="lp-demo-seal" role="img" aria-label={sector.stamp}>
            <span>{sector.stamp}</span>
          </div>
          <p className="lp-demo-client">{sector.client}</p>
          <p className="lp-demo-norma">{sector.norma}</p>
        </div>
      </div>
    </section>
  )
}
