const LINES = [
  ['No es un boletín más.', 'No acumula enlaces para leer: deja cada aviso redactado y listo para aprobar.'],
  ['No inventa plazos.', 'Cada fecha viene de la norma, o se calcula desde su publicación — y se muestra cómo se calculó. Lo que no está verificado, se marca como por verificar.'],
  ['No es para todo el mundo.', 'Si solo quieres una alerta por email cuando sale algo de tu sector, Mi BOE es gratis y hace ese trabajo muy bien. La Mesa es para quien tiene que avisar a cada cliente, uno por uno.'],
] as const

export default function NotThis() {
  return (
    <section className="lp-section" aria-labelledby="lp-not-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Con toda honestidad</p>
        <h2 id="lp-not-title" className="lp-h2">Lo que La Mesa no es.</h2>
        <ul className="lp-not">
          {LINES.map(([lead, rest]) => (
            <li key={lead}>
              <strong>{lead}</strong> {rest}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
