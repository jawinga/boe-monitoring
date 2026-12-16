'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'
import CommandPalette from './CommandPalette'

const ICON = { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

function SearchIcon() {
  return <svg {...ICON}><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
}

const NAV_LINKS = [
  { label: 'Resumen',   href: '/',           icon: <svg {...ICON}><path d="M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V7Z" /></svg> },
  { label: 'Acciones',  href: '/matches',    icon: <svg {...ICON}><circle cx="8" cy="8" r="5.5" /><path d="m5.8 8.2 1.6 1.6 2.9-3.2" /></svg> },
  { label: 'Normativa', href: '/regulatory', icon: <svg {...ICON}><path d="M4 2.5h5l3 3v8H4v-11Z" /><path d="M9 2.5v3h3M6 8.5h4M6 11h4" /></svg> },
  { label: 'Clientes',  href: '/clients',    icon: <svg {...ICON}><circle cx="8" cy="5.5" r="2.5" /><path d="M3 13.5c.5-2.5 2.5-3.5 5-3.5s4.5 1 5 3.5" /></svg> },
]

function OpefluxLogo() {
  return (
    <Link href="/" className="flex items-center gap-2 cursor-pointer" aria-label="Opeflux — inicio">
      <span className="h-3 w-3 rounded-[4px] bg-accent" aria-hidden />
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

export default function Navbar({ user: initialUser }: NavbarProps) {
  // Client pages cannot read the session on the server; they pass an empty user and we load it here.
  const [user, setUser] = useState(initialUser)
  useEffect(() => {
    if (initialUser.email) {
      setUser(initialUser)
      return
    }
    let cancelled = false
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => { if (!cancelled && u?.email) setUser({ email: u.email, fullName: u.fullName ?? null, role: u.role === 'admin' ? 'admin' : 'member' }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [initialUser.email, initialUser.fullName, initialUser.role])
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
    <>
      {/* Desktop: Linear-style left sidebar */}
      <aside
        data-app-sidebar
        className="fixed inset-y-0 left-0 z-50 hidden w-[216px] flex-col border-r border-border-light bg-bg-primary md:flex"
        aria-label="Navegación principal"
      >
        <div className="flex h-11 items-center px-3">
          <OpefluxLogo />
        </div>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="mx-2 mb-3 flex items-center gap-2 rounded-md border border-border-light bg-bg-secondary px-2 py-1.5 text-left font-sans text-[12px] text-text-muted cursor-pointer hover:border-border-heavy hover:text-text-secondary"
          aria-label="Abrir paleta de comandos"
        >
          <SearchIcon />
          <span className="flex-1">Buscar o ir a…</span>
          <kbd>⌘K</kbd>
        </button>

        <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted">Espacio de trabajo</p>
        <ul className="flex flex-col gap-px px-2" role="list">
          {NAV_LINKS.map(({ label, href, icon }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-sans transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-bg-elevated text-text-primary'
                      : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
                  }`}
                >
                  <span className={isActive ? 'text-accent' : 'text-text-muted'}>{icon}</span>
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="mt-auto border-t border-border-light p-2">
          <UserMenu email={user.email} fullName={user.fullName} role={user.role} />
        </div>
      </aside>

      {/* Mobile: compact top bar */}
      <nav
        className="sticky top-0 z-50 border-b border-border-light bg-bg-primary md:hidden"
        aria-label="Navegación principal"
      >
        <div className="flex h-11 items-center justify-between px-3">
          <OpefluxLogo />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-md border border-border-light px-2 py-1 text-text-muted cursor-pointer"
              aria-label="Abrir paleta de comandos"
            >
              <SearchIcon />
            </button>
            <UserMenu email={user.email} fullName={user.fullName} role={user.role} compact />
          </div>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto border-t border-border-light px-2 py-1.5">
          {NAV_LINKS.map(({ label, href }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link
                key={label}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-sans cursor-pointer ${
                  isActive ? 'bg-bg-elevated text-text-primary' : 'text-text-secondary'
                }`}
              >
                {label}
              </Link>
            )
          })}
        </div>
      </nav>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  )
}
