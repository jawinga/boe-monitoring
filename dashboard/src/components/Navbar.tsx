'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'

const NAV_LINKS = [
  { label: 'Resumen',       href: '/' },
  { label: 'Normativa',     href: '/regulatory' },
  { label: 'Coincidencias', href: '/matches' },
  { label: 'Clientes',      href: '/clients' },
]

function OpefluxLogo() {
  return (
    <Link href="/" className="flex items-center gap-1 cursor-pointer" aria-label="Opeflux — inicio">
      <span className="font-serif text-2xl font-bold tracking-tight text-text-primary uppercase flex items-center leading-none">
        OPE<span className="text-text-secondary font-normal italic">FLUX</span>
      </span>
      <span className="font-mono text-[10px] uppercase leading-none border border-border-heavy px-1 ml-2 translate-y-[-2px]">
        Monitor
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

  return (
    <nav
      className="sticky top-0 z-50 bg-bg-primary border-b border-border-heavy"
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-4">
        <OpefluxLogo />

        {/* Nav links */}
        <ul className="hidden items-center gap-6 md:flex" role="list">
          {NAV_LINKS.map(({ label, href }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative px-1 py-1 text-xs font-sans tracking-widest uppercase transition-colors cursor-pointer border-b-2 ${
                    isActive 
                      ? 'text-text-primary border-border-heavy font-bold' 
                      : 'text-text-secondary border-transparent hover:text-text-primary hover:border-border-light'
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
        className="flex items-center gap-4 border-t border-border-light md:hidden bg-bg-secondary px-6 py-3"
      >
        <div className="flex flex-1 items-center gap-4 overflow-x-auto">
        {NAV_LINKS.map(({ label, href }) => {
          const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={`whitespace-nowrap px-2 py-1 text-xs font-sans uppercase tracking-widest transition-colors cursor-pointer border-b-2 ${
                isActive 
                  ? 'text-text-primary border-border-heavy font-bold' 
                  : 'text-text-secondary border-transparent hover:text-text-primary hover:border-border-light'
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
