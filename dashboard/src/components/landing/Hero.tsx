import Image from 'next/image'
import { DEMO_HREF } from './content'

export default function Hero() {
  return (
    <section className="lp-hero" aria-labelledby="lp-title">
      <div className="lp-hero-wash" aria-hidden="true" />
      <div className="lp-wrap lp-hero-copy">
        <p className="lp-kicker">La Mesa · Para gestorías</p>
        <h1 id="lp-title" className="lp-title">
          El BOE, leído cada mañana. Para cada uno de tus clientes.
        </h1>
        <p className="lp-sub">
          Cada día, La Mesa lee el Boletín Oficial, cruza cada norma con tu cartera — sector, convenio,
          territorio y tipo de empresa — y te deja las cartas listas para aprobar. Sin buscar. Sin perderte nada.
        </p>
        <div className="lp-cta-row">
          <a href={DEMO_HREF} className="lp-btn lp-btn-primary lp-btn-lg">Ver una mañana de ejemplo</a>
          <a href="#como-funciona" className="lp-btn lp-btn-ghost lp-btn-lg">Cómo funciona</a>
        </div>
        <p className="lp-micro">Sin registro · Datos de ejemplo · Dos minutos</p>
      </div>

      <div className="lp-wrap lp-stage">
        {/* Phase 4 replaces this still with the muted background video + a warm-graded poster. */}
        <div className="lp-video-window" aria-hidden="true" />
        <figure className="lp-product">
          <div className="lp-arch">
            <Image
              src="/landing/hero-mesa.webp"
              alt="La Mesa de hoy: la primera carta lista para aprobar, con el cliente, el plazo y el motivo por el que le afecta la norma."
              width={1100}
              height={602}
              priority
              unoptimized
              sizes="(min-width: 1180px) 1040px, 92vw"
            />
          </div>
          <figcaption className="lp-caption">La Mesa de hoy — 5 cartas listas · Datos de ejemplo</figcaption>
        </figure>
      </div>
    </section>
  )
}
