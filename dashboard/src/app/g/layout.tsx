import Link from 'next/link'
import { Fraunces, Inter, JetBrains_Mono } from 'next/font/google'
import './mesa.css'

const serif = Fraunces({ subsets: ['latin'], variable: '--g-serif', axes: ['opsz', 'SOFT'], display: 'swap' })
const sans = Inter({ subsets: ['latin'], variable: '--g-sans', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--g-mono', display: 'swap' })

export const metadata = {
  title: 'La Mesa — Opeflux',
}

export default function MesaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`mesa ${serif.variable} ${sans.variable} ${mono.variable}`}>
      <header className="mesa-bar">
        <div className="mesa-wrap mesa-bar-inner">
          <Link href="/g" className="mesa-brand" aria-label="Opeflux, La Mesa">
            <span className="mesa-brand-mark" aria-hidden>O</span>
            <span>Opeflux</span>
            <span className="mesa-brand-sep" aria-hidden>/</span>
            <span className="mesa-brand-desk">La Mesa</span>
          </Link>
          <nav className="mesa-nav" aria-label="Otras vistas">
            <Link href="/matches">Todas las acciones</Link>
            <Link href="/clients">Clientes</Link>
            <Link href="/regulatory">BOE</Link>
          </nav>
        </div>
      </header>
      {children}
    </div>
  )
}
