'use client'

import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

interface UserMenuProps {
  email: string
  fullName: string | null
  role: 'admin' | 'member'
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

export default function UserMenu({ email, fullName, role }: UserMenuProps) {
  const router = useRouter()

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = getInitials(fullName, email)

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right lg:block">
        <p className="text-xs font-medium" style={{ color: '#1a1a1a' }}>{fullName ?? email}</p>
        <p className="text-[10px]" style={{ color: '#9ca3af' }}>{role === 'admin' ? 'Admin' : 'Miembro'}</p>
      </div>
      <div
        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white cursor-default select-none"
        style={{ backgroundColor: '#1E40AF' }}
        title={email}
        aria-label={`Usuario: ${fullName ?? email}`}
      >
        {initials}
      </div>
      <button
        onClick={handleSignOut}
        className="rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer"
        style={{ color: '#6b7280' }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#f5f5f4'
          e.currentTarget.style.color = '#1a1a1a'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent'
          e.currentTarget.style.color = '#6b7280'
        }}
      >
        Salir
      </button>
    </div>
  )
}
