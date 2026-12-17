import Image from 'next/image'
import Reveal from './Reveal'

const STEPS = [
  {
    n: '1',
    title: 'Llega el BOE',
    lead: 'A las 7:45, La Mesa ya ha leído el boletín de hoy.',
    body: 'Cada disposición queda registrada con su fuente oficial enlazada. Nada se resume de memoria: puedes abrir la norma original en boe.es con un clic.',
    img: '/landing/step-1-mesa.webp', w: 1160, h: 640,
    alt: 'La mesa de hoy: el resumen de la mañana con las disposiciones del BOE de hoy y la primera carta lista para revisar.',
    caption: 'La mesa de hoy — datos de ejemplo.',
  },
  {
    n: '2',
    title: 'Se cruza con tu cartera',
    lead: 'Cada norma se compara con cada cliente.',
    body: 'Sector (CNAE), convenio colectivo, provincia y tipo de empresa. Solo lo que encaja llega a tu mesa; el resto no te molesta.',
    img: '/landing/step-2-cola.webp', w: 1160, h: 360,
    alt: 'La cola de acciones: lista de coincidencias entre normas y clientes, con prioridad, cliente y plazo, ordenadas por prioridad.',
    caption: 'La cola — 5 coincidencias, ordenadas por prioridad. Datos de ejemplo.',
  },
  {
    n: '3',
    title: 'Las cartas están listas',
    lead: 'Cada coincidencia llega como una carta.',
    body: 'Qué cambia, para quién, hasta cuándo — y el aviso ya redactado para tu cliente. Tú apruebas, editas o descartas. Aprobar es una tecla.',
    img: '/landing/step-3-carta.webp', w: 780, h: 700,
    alt: 'Una carta de la mesa con el sello de aprobada: el aviso redactado para el cliente, listo para copiar.',
    caption: 'Una carta aprobada — el aviso, listo para enviar. Datos de ejemplo.',
  },
] as const

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="lp-section" aria-labelledby="lp-how-title">
      <div className="lp-wrap">
        <p className="lp-kicker">Cómo funciona</p>
        <h2 id="lp-how-title" className="lp-h2">La mañana, en orden.</h2>
        <p className="lp-lede">Tres pasos, y el trabajo ya está hecho cuando te sientas con el café.</p>

        <ol className="lp-steps">
          {STEPS.map((s, i) => (
            <li key={s.n} className="lp-step">
              <Reveal delayMs={i * 150} className="lp-step-card">
                <div className="lp-step-text">
                  <p className="lp-step-n" aria-hidden="true">Paso {s.n}</p>
                  <h3 className="lp-h3">{s.title}</h3>
                  <p className="lp-step-lead">{s.lead}</p>
                  <p className="lp-step-body">{s.body}</p>
                </div>
                <figure className="lp-step-fig">
                  <div className="lp-arch lp-arch-step">
                    <Image src={s.img} alt={s.alt} width={s.w} height={s.h} unoptimized loading="lazy" sizes="(min-width: 900px) 560px, 92vw" />
                  </div>
                  <figcaption className="lp-caption lp-caption-step">{s.caption}</figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ol>
        <p className="lp-mono-line">
          Sustituye: la lectura manual del BOE, la hoja de cálculo de clientes y el aviso copiado a mano.
        </p>
      </div>
    </section>
  )
}
