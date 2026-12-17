export default function Problem() {
  return (
    <section className="lp-section lp-problem" aria-labelledby="lp-problem-title">
      <div className="lp-wrap">
        <p className="lp-kicker">El problema</p>
        <h2 id="lp-problem-title" className="lp-h2">
          Son las ocho. El BOE ya ha publicado. Tu cartera tiene doscientos clientes.
        </h2>
        <div className="lp-prose">
          <p>
            Cada mañana, el BOE publica nuevas disposiciones. Algunas cambian lo que tus clientes tienen que hacer,
            cuándo tienen que hacerlo y con qué plazo. Otras abren una ayuda que solo se puede pedir durante unos días.
          </p>
          <p>
            Leerlo todo es imposible; leerlo por encima es arriesgado. Y cada norma que se te escapa es una llamada que
            no hiciste a tiempo — o una ayuda que tu cliente descubre por otro lado.
          </p>
        </div>
        <p className="lp-mono-line">El BOE se publica todos los días, excepto domingos y festivos.</p>
      </div>
    </section>
  )
}
