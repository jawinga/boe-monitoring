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

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="hidden items-center gap-2 border border-border-light px-2 py-1 font-mono text-[11px] text-text-secondary cursor-pointer hover:border-text-primary hover:text-text-primary md:flex"
          aria-label="Abrir paleta de comandos"
        >
          Buscar o ir a… <kbd className="border border-border-light px-1 text-[10px]">⌘K</kbd>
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
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </nav>
  )
}
