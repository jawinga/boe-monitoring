import { Fraunces, Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

// Loaded once for the whole app. styles/tokens.css maps these to --font-serif/sans/mono.
const serif = Fraunces({ subsets: ['latin'], variable: '--nf-serif', axes: ['opsz', 'SOFT'], display: 'swap' })
const sans = Inter({ subsets: ['latin'], variable: '--nf-sans', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--nf-mono', display: 'swap' })

export const metadata = {
  title: 'Opeflux — Monitor Normativo',
  description: 'Monitorización de normativa BOE/BORME e impacto en cartera de clientes',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased bg-bg-primary text-text-primary selection:bg-black selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border-2 focus:border-border-heavy focus:bg-bg-elevated focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:uppercase focus:tracking-widest"
        >
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  )
}
