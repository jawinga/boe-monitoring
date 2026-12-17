'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import UserMenu from './UserMenu'

const NAV_LINKS = [
  { label: 'Resumen',       href: '/resumen' },
  { label: 'Normativa',     href: '/regulatory' },
  { label: 'Coincidencias', href: '/matches' },
  { label: 'Tablero',       href: '/matches/tablero' },
  { label: 'Clientes',      href: '/clients' },
]

function MesaLogo() {
  return (
    <Link
      href="/resumen"
      className="inline-flex min-h-11 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      aria-label="La Mesa, inicio"
    >
      <img src="/brand/la-mesa-light.svg" alt="" width={58} height={28} className="block h-7 w-auto" />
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
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const isActive = (href: string) =>
    href === '/matches' ? pathname.startsWith(href) && !pathname.startsWith('/matches/tablero') : pathname.startsWith(href)

  // Close the mobile menu on navigation and on Escape.
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const linkBase =
    'inline-flex min-h-11 items-center rounded-md px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

  return (
    <nav className="sticky top-0 z-20 border-b border-rule bg-bg" aria-label="Navegación principal">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6">
        <MesaLogo />

        <ul className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={isActive(href) ? 'page' : undefined}
                className={`${linkBase} ${
                  isActive(href)
                    ? 'bg-bg-sunken font-medium text-ink'
                    : 'text-ink-2 hover:bg-bg-sunken hover:text-ink'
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

        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-control bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:hidden"
        >
          <span aria-hidden="true" className="text-base leading-none">{open ? '✕' : '☰'}</span>
          Menú
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-rule bg-bg px-4 pb-4 pt-2 md:hidden">
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map(({ label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? 'page' : undefined}
                  className={`${linkBase} w-full text-base ${
                    isActive(href) ? 'bg-bg-sunken font-medium text-ink' : 'text-ink-2 hover:bg-bg-sunken'
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-rule pt-3">
            <UserMenu email={user.email} fullName={user.fullName} role={user.role} compact />
          </div>
        </div>
      )}
    </nav>
  )
}
