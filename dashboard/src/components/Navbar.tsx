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
    <Link href="/" className="flex items-center gap-2 cursor-pointer" aria-label="Opeflux — inicio">
      <div
        className="flex h-8 w-8 items-center justify-center rounded-lg"
        style={{ backgroundColor: '#1E40AF' }}
        aria-hidden="true"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <circle cx="9" cy="9" r="7" stroke="white" strokeWidth="2" />
          <circle cx="9" cy="9" r="3.5" fill="white" fillOpacity="0.85" />
        </svg>
      </div>
      <span className="text-[17px] font-semibold tracking-tight">
        <span style={{ color: '#1a1a1a' }}>Ope</span>
        <span style={{ color: '#1E40AF' }}>flux</span>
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
      className="sticky top-0 z-50 bg-white"
      style={{ borderBottom: '1px solid #e5e5e5' }}
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-3">
        <OpefluxLogo />

        {/* Nav links */}
        <ul className="hidden items-center gap-1 md:flex" role="list">
          {NAV_LINKS.map(({ label, href }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    color: isActive ? '#1E40AF' : '#6b7280',
                    backgroundColor: isActive ? '#dbeafe' : 'transparent',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = '#f5f5f4'
                      e.currentTarget.style.color = '#1a1a1a'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'transparent'
                      e.currentTarget.style.color = '#6b7280'
                    }
                  }}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>

        <UserMenu email={user.email} fullName={user.fullName} role={user.role} />
      </div>

      {/* Mobile nav */}
      <div
        className="flex items-center gap-1 overflow-x-auto px-4 pb-2 md:hidden"
        style={{ borderTop: '1px solid #e5e5e5' }}
      >
        {NAV_LINKS.map(({ label, href }) => {
          const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer"
              style={{
                color: isActive ? '#1E40AF' : '#6b7280',
                backgroundColor: isActive ? '#dbeafe' : 'transparent',
              }}
            >
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
