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
        <p className="text-xs font-medium text-white/90">{fullName ?? email}</p>
        <p className="text-[10px] text-white/50">{role === 'admin' ? 'Admin' : 'Miembro'}</p>
      </div>
      <div
        className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-[#4a35c4]"
        title={email}
      >
        {initials}
      </div>
      <button
        onClick={handleSignOut}
        className="rounded-md px-2 py-1 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        Salir
      </button>
    </div>
  )
}
