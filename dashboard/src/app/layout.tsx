import './globals.css'

export const metadata = {
  title: 'Opeflux — Monitor Normativo',
  description: 'Monitorización de normativa BOE/BORME e impacto en cartera de clientes',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased bg-bg-primary text-text-primary selection:bg-black selection:text-white">
        {children}
      </body>
    </html>
  )
}
