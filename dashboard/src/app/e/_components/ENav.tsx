'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const LINKS = [
  { label: 'Resumen', href: '/e' },
  { label: 'Acciones', href: '/e/matches' },
  { label: 'Normativa', href: '/e/regulatory' },
  { label: 'Clientes', href: '/e/clients' },
]

export default function ENav({ name, email }: { name: string | null; email: string }) {
  const pathname = usePathname()
  const router = useRouter()

  async function signOut() {
    const supabase = createSupabaseBrowserClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initial = (name ?? email).trim().charAt(0).toUpperCase()

  return (
    <header className="sticky top-0 z-40 border-b border-ve-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/e" className="flex items-center gap-2.5" aria-label="Opeflux — resumen">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ve-accent text-sm font-bold text-white">
            O
          </span>
          <span className="hidden text-[17px] font-semibold tracking-tight text-ve-ink sm:inline">Opeflux</span>
        </Link>

        <nav aria-label="Principal" className="flex items-center gap-1">
          {LINKS.map((l) => {
            const active = l.href === '/e' ? pathname === '/e' : pathname.startsWith(l.href)
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? 'bg-ve-accent-soft text-ve-accent-strong' : 'text-ve-body hover:bg-ve-soft'
                }`}
              >
                {l.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ve-soft text-sm font-semibold text-ve-ink"
            title={email}
            aria-hidden
          >
            {initial}
          </span>
          <button
            type="button"
            onClick={signOut}
            className="cursor-pointer rounded-lg px-2 py-1.5 text-sm font-medium text-ve-muted hover:bg-ve-soft hover:text-ve-ink"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
  )
}
