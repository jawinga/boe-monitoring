const QA = [
  [
    '¿Y si a La Mesa se le escapa una norma?',
    'Puede pasar, y lo decimos claro. La Mesa lee el BOE cada día y registra lo que publica, pero ninguna lectura automática sustituye tu criterio. Por eso cada coincidencia enlaza a la norma original en boe.es: puedes comprobarla en un clic.',
  ],
  [
    '¿Mis clientes tienen que hacer algo?',
    'No. La Mesa trabaja con la cartera que tú ya tienes. Tus clientes no ven nada hasta que tú apruebas el aviso.',
  ],
  [
    '¿Cuánto tarda en estar en marcha?',
    'Dar de alta tu cartera y ver tu primera mañana es el primer paso del piloto, y lo hacemos contigo.',
  ],
  [
    '¿Qué pasa si no me convence?',
    'El piloto dura 30 días. Si al final no te convence, te vas sin quedarte con nada pendiente.',
  ],
] as const

export default function Faq() {
  return (
    <section id="preguntas" className="lp-section" aria-labelledby="lp-faq-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Preguntas</p>
        <h2 id="lp-faq-title" className="lp-h2">Lo que nos preguntarías en la primera llamada.</h2>
        <div className="lp-faq">
          {QA.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
