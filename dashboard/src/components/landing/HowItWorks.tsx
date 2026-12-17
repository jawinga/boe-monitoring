import StepsFlow from './StepsFlow'
import { SunShape, CirclesShape, StampShape } from './StepShapes'

const SHAPES = [SunShape, CirclesShape, StampShape]

const STEPS = [
  { n: '1', title: 'Llega el BOE', lead: 'A las 7:45, La Mesa ya ha leído el boletín de hoy.' },
  { n: '2', title: 'Se cruza con tu cartera', lead: 'Solo lo que encaja con cada cliente llega a tu mesa.' },
  { n: '3', title: 'Las cartas están listas', lead: 'Apruebas, editas o descartas. Aprobar es una tecla.' },
] as const

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="lp-section" aria-labelledby="lp-how-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Cómo funciona</p>
        <h2 id="lp-how-title" className="lp-h2">La mañana, en orden.</h2>
        <p className="lp-lede">Tres pasos, y el trabajo ya está hecho cuando te sientas con el café.</p>

        <StepsFlow>
          {STEPS.map((s, i) => {
            const Shape = SHAPES[i]
            return (
              <li key={s.n} className="lp-step" style={{ ['--i' as string]: i }}>
                <div className="lp-step-card">
                  <p className="lp-step-n" aria-hidden="true">{s.n}</p>
                  <div>
                    <h3 className="lp-h3">{s.title}</h3>
                    <p className="lp-step-lead">{s.lead}</p>
                  </div>
                  <div className="lp-step-shape"><Shape /></div>
                </div>
              </li>
            )
          })}
        </StepsFlow>
      </div>
    </section>
  )
}
