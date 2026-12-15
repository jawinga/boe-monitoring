'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'

const NAV_LINKS = [
  { label: 'Hoy',           href: '/' },
  { label: 'Clientes',      href: '/clients' },
  { label: 'Acciones',      href: '/matches' },
  { label: 'Disposiciones', href: '/regulatory' },
]

function OpefluxLogo() {
  return (
    <Link href="/" className="flex items-center gap-3" aria-label="Opeflux — inicio">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand text-xl font-extrabold text-white">O</span>
      <span className="text-xl font-extrabold tracking-tight text-text-primary">Opeflux</span>
    </Link>
  )
}

interface NavbarProps {
  user: {
    email: string
    fullName: string | null
    role: 'admin' | 'member'
  }
}

export default function Navbar({ user }: NavbarProps) {
  const pathname = usePathname()

  return (
    <nav
      className="sticky top-0 z-50 border-b border-border-heavy bg-bg-primary/90 backdrop-blur"
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-[1180px] items-center justify-between px-6 py-4">
        <OpefluxLogo />

        {/* Nav links */}
        <ul className="hidden items-center gap-1 rounded-full bg-bg-secondary p-1 md:flex" role="list">
          {NAV_LINKS.map(({ label, href }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-full px-5 py-2 text-[0.95rem] font-bold transition-colors ${
                    isActive
                      ? 'bg-bg-elevated text-brand shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="hidden md:block">
          <UserMenu email={user.email} fullName={user.fullName} role={user.role} />
        </div>
      </div>

      {/* Mobile nav */}
      <div
        className="flex items-center gap-4 md:hidden bg-bg-secondary px-6 py-2"
      >
        <div className="flex flex-1 items-center gap-4 overflow-x-auto">
        {NAV_LINKS.map(({ label, href }) => {
          const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                isActive ? 'bg-bg-elevated text-brand shadow-sm' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </Link>
          )
        })}
        </div>
        <UserMenu email={user.email} fullName={user.fullName} role={user.role} compact />
      </div>
    </nav>
  )
}
