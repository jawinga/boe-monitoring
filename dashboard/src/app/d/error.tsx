'use client'

import { ErrorPanel } from '@/components/midnight/ui'

export default function MidnightError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorPanel
      title="No hemos podido cargar esta vista."
      detail="Algo ha fallado al leer los datos. No mostramos nada parcial para que no decidas con información incompleta."
      onRetry={reset}
    />
  )
}
