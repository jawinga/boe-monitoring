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

  // Session not loaded yet (or failed): no blank avatar, only the sign-out action
  if (!email) {
    return (
      <button onClick={handleSignOut} className="px-2 py-1 font-sans text-[12px] text-text-secondary hover:text-accent-danger cursor-pointer">
        Salir
      </button>
    )
  }

  if (compact) {
    return (
      <button
        onClick={handleSignOut}
        className="flex-shrink-0 font-sans text-[12px] text-text-secondary hover:text-accent-danger transition-colors cursor-pointer"
        title={email}
      >
        Salir
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2 px-1">
      <div
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-bg font-mono text-[10px] font-medium text-accent select-none"
        title={email}
        aria-label={`Usuario: ${fullName ?? email}`}
      >
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-sans text-[12px] leading-tight text-text-primary">{fullName ?? email.split('@')[0]}</p>
        <p className="font-mono text-[10px] leading-tight text-text-muted">{role === 'admin' ? 'admin' : 'miembro'}</p>
      </div>
      <button
        onClick={handleSignOut}
        className="rounded px-1.5 py-1 font-sans text-[11px] text-text-muted transition-colors cursor-pointer hover:bg-bg-secondary hover:text-accent-danger"
      >
        Salir
      </button>
    </div>
  )
}
