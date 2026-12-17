import Link from 'next/link'
import { LOGIN_HREF, NAV_ITEMS, TAGLINE } from './content'

export default function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <p className="lp-footer-tag">{TAGLINE}</p>
        <nav aria-label="Pie de página" className="lp-footer-links">
          {NAV_ITEMS.map((i) => (
            <a key={i.href} href={i.href}>{i.label}</a>
          ))}
          <Link href={LOGIN_HREF}>Acceso</Link>
        </nav>
        <p className="lp-footer-sources">
          Fuentes:{' '}
          <a href="https://www.boe.es" target="_blank" rel="noopener noreferrer">
            Boletín Oficial del Estado (boe.es)<span className="lp-sr"> (se abre en una pestaña nueva)</span>
          </a>{' '}
          ·{' '}
          <a href="https://www.infosubvenciones.es" target="_blank" rel="noopener noreferrer">
            Base de Datos Nacional de Subvenciones (infosubvenciones.es)<span className="lp-sr"> (se abre en una pestaña nueva)</span>
          </a>
        </p>
        <p className="lp-footer-made">Hecho en Málaga.</p>
        <p className="lp-footer-fine">
          La Mesa lee el BOE y la BDNS y te muestra lo que encuentra. La decisión de avisar a un cliente es siempre tuya.
        </p>
        <p className="lp-footer-legal">
          <Link href="/aviso-legal">Aviso legal</Link> · <Link href="/privacidad">Privacidad</Link>
        </p>
      </div>
    </footer>
  )
}
