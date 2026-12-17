import { formatLongDate, type TodayFigures } from '@/lib/landing-stats'

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many
}

/** One honest line of real figures. No trend, no chart. Renders no numbers when there is no data. */
export default function TodayStrip({ figures }: { figures: TodayFigures | null }) {
  return (
    <section className="lp-strip" aria-label="Cifras reales del día">
      <div className="lp-wrap">
        {figures ? (
          <p className="lp-strip-line">
            <strong>Hoy, {formatLongDate(figures.date)}:</strong>{' '}
            {figures.published} {plural(figures.published, 'disposición publicada', 'disposiciones publicadas')} en el BOE.
            {figures.matched !== null && (
              <>
                {' '}
                {figures.matched} {plural(figures.matched, 'coincide', 'coinciden')} con la cartera de ejemplo.
              </>
            )}
          </p>
        ) : null}
        <p className="lp-strip-source">
          Fuente: Boletín Oficial del Estado, sumario de hoy. La cartera de ejemplo es la del panel de demostración.
        </p>
      </div>
    </section>
  )
}
