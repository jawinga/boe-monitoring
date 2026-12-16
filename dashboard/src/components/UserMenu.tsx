'use client'

import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui'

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
  return email ? email.slice(0, 2).toUpperCase() : '··'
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
  const displayName = fullName ?? (email ? email.split('@')[0] : 'Cuenta')
  const roleLabel = role === 'admin' ? 'Admin' : 'Miembro'

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{displayName}</p>
          <p className="truncate font-mono text-xs text-muted" title={email}>
            {roleLabel} · {email}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleSignOut} className="shrink-0">
          Salir
        </Button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right lg:block">
        <p className="text-sm font-medium leading-tight text-ink">{displayName}</p>
        <p className="font-mono text-xs text-muted">{roleLabel}</p>
      </div>
      <div
        className="flex h-9 w-9 select-none items-center justify-center rounded-full bg-ink font-mono text-xs text-on-solid"
        title={email}
        role="img"
        aria-label={`Usuario: ${fullName ?? email}`}
      >
        {initials}
      </div>
      <Button variant="secondary" size="sm" onClick={handleSignOut}>
        Salir
      </Button>
    </div>
  )
}
