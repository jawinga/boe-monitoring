'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'

const NAV_LINKS = [
  { label: 'Hoy',        href: '/' },
  { label: 'Acciones',   href: '/matches' },
  { label: 'Clientes',   href: '/clients' },
  { label: 'Normativa',  href: '/regulatory' },
]

function OpefluxLogo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Opeflux — inicio">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-terracotta font-display text-2xl font-extrabold leading-none text-white">
        o
      </span>
      <span className="font-display text-2xl font-extrabold leading-none text-text-primary">
        opeflux<span className="text-terracotta">.</span>
      </span>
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
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <nav className="sticky top-0 z-50 bg-bg-primary/90 backdrop-blur" aria-label="Navegación principal">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-4">
        <OpefluxLogo />

        <ul className="hidden items-center gap-1 rounded-full bg-sand p-1.5 md:flex" role="list">
          {NAV_LINKS.map(({ label, href }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={isActive(href) ? 'page' : undefined}
                className={`block rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                  isActive(href)
                    ? 'bg-terracotta text-white shadow-warm'
                    : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
                }`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden md:block">
          <UserMenu email={user.email} fullName={user.fullName} role={user.role} />
        </div>
      </div>

      {/* Mobile nav: every section + sign out */}
      <div className="flex items-center gap-2 px-4 pb-3 md:hidden">
        <div className="flex flex-1 items-center gap-1 overflow-x-auto rounded-full bg-sand p-1">
          {NAV_LINKS.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              aria-current={isActive(href) ? 'page' : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                isActive(href) ? 'bg-terracotta text-white' : 'text-text-secondary'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
        <UserMenu email={user.email} fullName={user.fullName} role={user.role} compact />
      </div>
    </nav>
  )
}
