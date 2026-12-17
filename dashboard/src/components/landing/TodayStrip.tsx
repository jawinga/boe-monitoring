import { formatLongDate, type TodayFigures } from '@/lib/landing-stats'

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many
}

/** ISO date (YYYY-MM-DD) of today in Spain, independent of the server timezone. */
function todayInMadrid(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
}

/**
 * One honest line of real figures. No trend, no chart.
 * Renders nothing at all when there is no data (never a source line without figures).
 */
export default function TodayStrip({ figures }: { figures: TodayFigures | null }) {
  if (!figures) return null
  const isToday = figures.date === todayInMadrid()
  const label = isToday ? 'Hoy' : 'Última lectura'
  const source = isToday ? 'sumario de hoy' : `sumario del ${formatLongDate(figures.date)}`

  return (
    <section className="lp-strip" aria-label="Cifras reales del día">
      <div className="lp-wrap">
        <p className="lp-strip-line">
          <strong>
            {label}, {formatLongDate(figures.date)}:
          </strong>{' '}
          {figures.published} {plural(figures.published, 'disposición publicada', 'disposiciones publicadas')} en el BOE.
          {figures.matched !== null && (
            <>
              {' '}
              {figures.matched} {plural(figures.matched, 'coincide', 'coinciden')} con la cartera de ejemplo.
            </>
          )}
        </p>
        <p className="lp-strip-source">
          Fuente: Boletín Oficial del Estado, {source}. La cartera de ejemplo es la del panel de demostración.
        </p>
      </div>
    </section>
  )
}
