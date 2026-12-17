import Link from 'next/link'

export const metadata = { title: 'Aviso legal — La Mesa' }

// Placeholder: legal text is written in Phase 5. Do not invent it here.
export default function Page() {
  return (
    <main id="main-content" className="mx-auto max-w-[640px] px-6 py-16 text-ink">
      <h1 style={{ fontFamily: 'var(--ds-font-serif)', fontSize: 'var(--ds-text-3xl)' }}>Aviso legal</h1>
      <p className="mt-4 text-ink-2">Esta página se publicará antes del lanzamiento del piloto.</p>
      <p className="mt-6"><Link href="/" className="underline">Volver al inicio</Link></p>
    </main>
  )
}
