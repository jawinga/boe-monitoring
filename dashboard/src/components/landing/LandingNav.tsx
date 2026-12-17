import Link from 'next/link'
import { LOGIN_HREF, NAV_ITEMS, PILOT_HREF } from './content'

export default function LandingNav() {
  return (
    <>
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-inner">
          <Link href="/" className="lp-wordmark" aria-label="La Mesa, inicio">
            <img src="/brand/la-mesa-light.svg" alt="" width={58} height={28} className="lp-logo" />
          </Link>
          <nav aria-label="Principal" className="lp-nav-links">
            {NAV_ITEMS.map((i) => (
              <a key={i.href} href={i.href}>{i.label}</a>
            ))}
          </nav>
          <div className="lp-nav-actions">
            <Link href={LOGIN_HREF} className="lp-btn lp-btn-ghost lp-btn-sm">Acceso</Link>
            <Link href={PILOT_HREF} className="lp-btn lp-btn-primary lp-btn-sm">Entrar en el piloto</Link>
          </div>
        </div>
      </header>
      {/* Mobile: the primary CTA lives in a sticky bottom pill. */}
      <div className="lp-pill-wrap">
        <Link href={PILOT_HREF} className="lp-btn lp-btn-primary lp-pill">Entrar en el piloto</Link>
      </div>
    </>
  )
}
