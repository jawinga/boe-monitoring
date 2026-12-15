'use client'

import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

interface UserMenuProps {
  email: string
  fullName: string | null
  role: 'admin' | 'member'
  /** Mobile: only the sign-out button */
  compact?: boolean
}

function getInitials(fullName: string | null, email: string): string {
  if (fullName) {
    const parts = fullName.trim().split(/\s+/)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return fullName.slice(0, 2).toUpperCase()
  }
  return email.slice(0, 2).toUpperCase()
}

export default function UserMenu({ email, fullName, role, compact = false }: UserMenuProps) {
  const router = useRouter()

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = getInitials(fullName, email)

  if (compact) {
    return (
      <button
        onClick={handleSignOut}
        className="flex-shrink-0 rounded-full bg-bg-elevated px-4 py-1.5 text-sm font-bold text-text-primary hover:bg-ochre transition-colors cursor-pointer"
        title={email}
      >
        Salir
      </button>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right lg:block">
        <p className="text-sm font-bold leading-none text-text-primary">{fullName ?? email.split('@')[0]}</p>
        <p className="mt-1 text-xs text-text-secondary">{role === 'admin' ? 'Administración' : 'Equipo'}</p>
      </div>
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-ochre text-sm font-extrabold text-text-primary select-none"
        title={email}
        aria-label={`Usuario: ${fullName ?? email}`}
      >
        {initials}
      </div>
      <button
        onClick={handleSignOut}
        className="rounded-full border border-line px-4 py-1.5 text-sm font-bold text-text-primary hover:bg-terracotta hover:border-terracotta hover:text-white transition-colors cursor-pointer"
      >
        Salir
      </button>
    </div>
  )
}
