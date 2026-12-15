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
        className="flex-shrink-0 font-mono text-[10px] font-bold uppercase tracking-widest text-text-primary border-b border-text-primary hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer"
        title={email}
      >
        Salir
      </button>
    )
  }

  return (
    <div className="flex items-center gap-4">
      <div className="hidden text-right lg:block">
        <p className="font-serif text-lg font-bold leading-none text-text-primary capitalize">{fullName ?? email.split('@')[0]}</p>
        <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary mt-1">{role === 'admin' ? 'Admin' : 'Miembro'}</p>
      </div>
      <div
        className="flex h-10 w-10 items-center justify-center font-mono text-sm font-bold text-bg-primary bg-text-primary border border-border-heavy cursor-default select-none transition-transform hover:scale-105"
        title={email}
        aria-label={`Usuario: ${fullName ?? email}`}
      >
        {initials}
      </div>
      <button
        onClick={handleSignOut}
        className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-primary border-b border-text-primary hover:text-accent-danger hover:border-accent-danger transition-colors cursor-pointer ml-2"
      >
        Salir
      </button>
    </div>
  )
}
