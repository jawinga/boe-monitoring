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
    <main className="min-h-screen  bg-bg-primary">
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        <header className="mb-4 flex items-end justify-between border-b border-border-heavy pb-3">
          <div>
            <p className="mb-1 font-mono text-[11px]  tracking-normal text-text-secondary">Cola de triaje</p>
            <h1 className="font-sans text-xl font-medium tracking-tight">Acciones</h1>
          </div>
          <p className="hidden font-mono text-[11px]  tracking-normal text-text-secondary md:block">
            <kbd>J</kbd> <kbd>K</kbd> moverse ·{' '}
            <kbd>P E C D</kbd> estado ·{' '}
            <kbd>H</kbd> aplazar ·{' '}
            <kbd>⌘K</kbd> paleta
          </p>
        </header>

        <Suspense fallback={<p role="status" className="py-24 text-center font-mono text-sm  tracking-normal">Cargando acciones…</p>}>
          <MatchesTriage me={{ fullName: user.fullName, email: user.email }} />
        </Suspense>
      </div>

      <Footer />
    </main>
  )
}
