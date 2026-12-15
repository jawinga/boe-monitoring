import './globals.css'

export const metadata = {
  title: 'Opeflux — Monitor Normativo',
  description: 'Monitorización de normativa BOE/BORME e impacto en cartera de clientes',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased bg-bg-primary text-text-primary ">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-border-heavy focus:bg-bg-elevated focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-medium focus:uppercase focus:tracking-normal"
        >
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  )
}
