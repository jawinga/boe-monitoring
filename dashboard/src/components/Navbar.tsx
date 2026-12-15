'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'
import CommandPalette from './CommandPalette'

const NAV_LINKS = [
  { label: 'Resumen',       href: '/' },
  { label: 'Acciones',      href: '/matches' },
  { label: 'Normativa',     href: '/regulatory' },
  { label: 'Clientes',      href: '/clients' },
]

function OpefluxLogo() {
  return (
    <Link href="/" className="flex items-center gap-2 cursor-pointer" aria-label="Opeflux — inicio">
      <span className="h-2.5 w-2.5 rounded-[3px] bg-accent" aria-hidden />
      <span className="font-sans text-[13px] font-medium tracking-tight text-text-primary leading-none">opeflux</span>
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
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <nav
      className="sticky top-0 z-50 bg-bg-primary border-b border-border-heavy"
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-[1560px] items-center justify-between px-4 h-11">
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
                  className={`rounded-[4px] px-2 py-1 text-[13px] font-sans transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-bg-elevated text-text-primary font-medium'
                      : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
                  }`}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="hidden items-center gap-2 border border-border-heavy bg-bg-secondary rounded-[5px] px-2 py-1 font-sans text-[12px] text-text-muted cursor-pointer hover:text-text-primary md:flex"
          aria-label="Abrir paleta de comandos"
        >
          Buscar o ir a… <kbd>⌘K</kbd>
        </button>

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
              className={`whitespace-nowrap px-2 py-1 text-xs font-sans  tracking-normal transition-colors cursor-pointer border-b ${
                isActive 
                  ? 'text-text-primary border-border-heavy font-medium' 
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
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </nav>
  )
}
