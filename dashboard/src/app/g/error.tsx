'use client'

export default function MesaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main-content" className="mesa-wrap mesa-main">
      <div className="mesa-error" role="alert">
        <h1>No hemos podido preparar tu mesa.</h1>
        <p>Algo ha fallado al cargar esta vista. No mostramos nada parcial para que no decidas con información incompleta.</p>
        <button type="button" className="mesa-btn mesa-btn-primary" onClick={reset}>Reintentar</button>
      </div>
    </main>
  )
}
