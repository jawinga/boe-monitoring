'use client'

import { Button, Card } from '@/components/ui'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-bg px-4 py-10 text-ink">
      <Card raised className="w-full max-w-md" tone="muted">
        <div role="alert" className="flex flex-col gap-4">
          <p className="m-0 font-mono text-xs tracking-wider text-accent">
            <span aria-hidden="true">✖ </span>Error
          </p>
          <h1 className="m-0 font-serif text-3xl font-medium leading-tight text-ink">Error al cargar el panel</h1>
          <p className="m-0 text-ink-2">
            No se pudieron leer los datos del panel, así que no mostramos nada a medias. Puede deberse a un problema temporal con la base de datos o la conexión de red.
          </p>
          {error.message && (
            <p className="m-0 break-words rounded-md bg-bg-sunken p-3 font-mono text-xs text-ink-2">{error.message}</p>
          )}
          <div>
            <Button variant="primary" onClick={reset}>Reintentar</Button>
          </div>
        </div>
      </Card>
    </main>
  )
}
