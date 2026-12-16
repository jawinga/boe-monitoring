'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const LINKS = [
  { label: 'Resumen', href: '/d' },
  { label: 'La Mesa', href: '/g' },
  { label: 'Acciones', href: '/d/matches' },
  { label: 'Normativa', href: '/d/regulatory' },
  { label: 'Clientes', href: '/d/clients' },
]

function initials(fullName: string | null, email: string) {
  const parts = (fullName ?? email).trim().split(/[\s@.]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

/** Shared navigation + user chip for La Mesa; mirrors the Midnight Ops sidebar entries. */
export default function MesaNav({ user }: { user: { email: string; fullName: string | null; role: 'admin' | 'member' } }) {
  const router = useRouter()
  async function signOut() {
    try {
      await createSupabaseBrowserClient().auth.signOut()
    } finally {
      router.push('/login')
    }
  }
  return (
    <>
      <nav className="mesa-nav" aria-label="Navegación principal">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={l.href === '/g' ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="mesa-user">
        <span className="mesa-user-avatar" aria-hidden>{initials(user.fullName, user.email)}</span>
        <span className="mesa-user-text">
          <span className="mesa-user-name">{user.fullName ?? user.email}</span>
          <span className="mesa-user-role">{user.role === 'admin' ? 'Administrador' : 'Equipo'}</span>
        </span>
        <button type="button" className="mesa-link" onClick={signOut}>Salir</button>
      </div>
    </>
  )
}
