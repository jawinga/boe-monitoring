import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import MatchesTriage from '@/components/triage/MatchesTriage'
import { getAuthUser } from '@/lib/auth'

export default async function MatchesPage() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        <header className="mb-4 flex items-end justify-between border-b-2 border-border-heavy pb-3">
          <div>
            <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-text-secondary">Cola de triaje</p>
            <h1 className="font-serif text-4xl font-bold tracking-tight">Acciones</h1>
          </div>
          <p className="hidden font-mono text-[11px] uppercase tracking-widest text-text-secondary md:block">
            <kbd className="border border-border-heavy px-1">J</kbd> <kbd className="border border-border-heavy px-1">K</kbd> moverse ·{' '}
            <kbd className="border border-border-heavy px-1">P E C D</kbd> estado ·{' '}
            <kbd className="border border-border-heavy px-1">H</kbd> aplazar ·{' '}
            <kbd className="border border-border-heavy px-1">⌘K</kbd> paleta
          </p>
        </header>

        <Suspense fallback={<p role="status" className="py-24 text-center font-mono text-sm uppercase tracking-widest">Cargando acciones…</p>}>
          <MatchesTriage me={{ fullName: user.fullName, email: user.email }} />
        </Suspense>
      </div>

      <Footer />
    </main>
  )
}
