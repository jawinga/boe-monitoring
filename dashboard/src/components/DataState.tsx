/** Distinct loading / error / empty states so a failure never looks like an empty queue. */

export function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center py-24 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy"
    >
      {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="border-2 border-accent-danger bg-accent-danger-bg p-10 text-center">
      <p className="font-serif text-2xl font-bold text-accent-danger mb-2">{message}</p>
      <p className="font-sans text-sm text-text-secondary mb-6">
        Esto no significa que no haya resultados: los datos no se han podido recuperar.
      </p>
      <button
        onClick={onRetry}
        className="font-mono text-xs font-bold uppercase tracking-widest bg-accent-danger text-bg-elevated px-5 py-2 border border-accent-danger hover:bg-bg-elevated hover:text-accent-danger transition-colors cursor-pointer"
      >
        Reintentar
      </button>
    </div>
  )
}

export function EmptyFiltered({ onClear, what }: { onClear: () => void; what: string }) {
  return (
    <div className="border border-border-heavy p-12 text-center bg-bg-elevated">
      <p className="font-serif text-2xl font-bold mb-2">Ninguna {what} coincide con los filtros</p>
      <p className="font-sans text-sm text-text-secondary mb-6">
        Prueba con otra búsqueda o quita algún filtro.
      </p>
      <button
        onClick={onClear}
        className="font-mono text-xs font-bold uppercase tracking-widest border border-text-primary px-5 py-2 hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
      >
        Limpiar filtros
      </button>
    </div>
  )
}
