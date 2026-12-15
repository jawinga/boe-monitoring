'use client'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
          <svg
            className="h-6 w-6 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="2"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
            />
          </svg>
        </div>
        <h1 className="mb-2 text-xl font-bold text-slate-900">
          Error al cargar el panel
        </h1>
        <p className="mb-6 text-sm text-slate-500">
          No se pudieron obtener los datos del panel. Esto puede deberse a un problema temporal con la base de datos o la conexion de red.
        </p>
        {error.message && (
          <p className="mb-6 rounded-lg bg-red-50 px-4 py-2 text-xs text-red-700 font-sans">
            {error.message}
          </p>
        )}
        <button
          onClick={reset}
          className="rounded-lg bg-[#4a35c4] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#3525a0] focus:outline-none focus:ring-2 focus:ring-[#4a35c4] focus:ring-offset-2"
        >
          Reintentar
        </button>
      </div>
    </main>
  )
}
