import { PILOT_HREF } from './content'

export default function Pricing() {
  return (
    <section id="precio" className="lp-section" aria-labelledby="lp-price-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Precio</p>
        <h2 id="lp-price-title" className="lp-h2">Un precio, sin letra pequeña.</h2>
        <div className="lp-prose">
          <p>
            Estamos abriendo el piloto con un grupo pequeño de gestorías. El precio se fija con ellas, antes de abrir la
            puerta a todo el mundo.
          </p>
        </div>
        <div className="lp-cta-row">
          <a href={PILOT_HREF} className="lp-btn lp-btn-primary lp-btn-lg">Quiero entrar en el piloto</a>
        </div>
      </div>
    </section>
  )
}
