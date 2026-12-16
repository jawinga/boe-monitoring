'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Command } from 'cmdk'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { isTypingTarget } from '@/lib/midnight'
import { MidnightContext, type MidnightAction } from './context'
import { Kbd } from './ui'

interface ShellUser {
  email: string
  fullName: string | null
  role: 'admin' | 'member'
}

const NAV = [
  { label: 'La Mesa', href: '/g', key: 'l', icon: 'M3 3.5h10v9H3zM5.5 6.5h5M5.5 9h3' },
  { label: 'Resumen', href: '/d', key: 'h', icon: 'M3 8.5L8 4l5 4.5V13H3z' },
  { label: 'Acciones', href: '/d/matches', key: 'm', icon: 'M3 4h10M3 8h10M3 12h6' },
  { label: 'Normativa', href: '/d/regulatory', key: 'r', icon: 'M4 2.5h6l2 2V13.5H4zM6 7h4M6 10h4' },
  { label: 'Clientes', href: '/d/clients', key: 'c', icon: 'M8 7.5a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5zM3.5 13c0-2.2 2-3.5 4.5-3.5s4.5 1.3 4.5 3.5' },
] as const

const SHORTCUTS: { group: string; items: { keys: string[]; label: string }[] }[] = [
  {
    group: 'Global',
    items: [
      { keys: ['⌘', 'K'], label: 'Paleta de comandos' },
      { keys: ['G', 'L'], label: 'Ir a La Mesa (aprobación matinal)' },
      { keys: ['G', 'H'], label: 'Ir a Resumen' },
      { keys: ['G', 'M'], label: 'Ir a Acciones' },
      { keys: ['G', 'R'], label: 'Ir a Normativa' },
      { keys: ['G', 'C'], label: 'Ir a Clientes' },
      { keys: ['?'], label: 'Esta ayuda' },
      { keys: ['Esc'], label: 'Cerrar' },
    ],
  },
  {
    group: 'Cola de acciones',
    items: [
      { keys: ['J'], label: 'Siguiente acción' },
      { keys: ['K'], label: 'Acción anterior' },
      { keys: ['1'], label: 'Marcar como Pendiente' },
      { keys: ['2'], label: 'Marcar como En curso' },
      { keys: ['3'], label: 'Marcar como Completada' },
      { keys: ['4'], label: 'Marcar como Descartada' },
      { keys: ['H'], label: 'Posponer hasta el viernes' },
      { keys: ['X'], label: 'Seleccionar / deseleccionar' },
      { keys: ['/'], label: 'Buscar' },
    ],
  },
]

function initials(fullName: string | null, email: string) {
  const src = (fullName ?? email).trim()
  const parts = src.split(/[\s@.]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export default function Shell({
  user,
  demoData,
  children,
}: {
  user: ShellUser
  demoData: boolean
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [pageActions, setPageActions] = useState<MidnightAction[]>([])
  const [pending, setPending] = useState<number | null>(null)
  const chord = useRef<number | null>(null)

  // Open-action counter in the sidebar. A failure just hides the counter; it never blocks navigation.
  useEffect(() => {
    let alive = true
    fetch('/api/matches?limit=1&open=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.counts) setPending(d.counts.pendiente + d.counts.en_curso)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [pathname])

  const go = useCallback((href: string) => router.push(href), [router])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setHelpOpen(false)
        setPaletteOpen((o) => !o)
        return
      }
      if (e.key === 'Escape') {
        if (helpOpen) setHelpOpen(false)
        return
      }
      if (paletteOpen || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '?') {
        e.preventDefault()
        setHelpOpen((o) => !o)
        return
      }
      const k = e.key.toLowerCase()
      if (chord.current && Date.now() - chord.current < 900) {
        const target = NAV.find((n) => n.key === k)
        chord.current = null
        if (target) {
          e.preventDefault()
          go(target.href)
        }
        return
      }
      if (k === 'g') chord.current = Date.now()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, helpOpen, paletteOpen])

  const ctx = useMemo(
    () => ({
      setPageActions,
      openPalette: () => setPaletteOpen(true),
      openHelp: () => setHelpOpen(true),
      paletteOpen,
      helpOpen,
    }),
    [paletteOpen, helpOpen],
  )

  async function signOut() {
    try {
      await createSupabaseBrowserClient().auth.signOut()
    } finally {
      router.push('/login')
    }
  }

  const navActions: MidnightAction[] = NAV.map((n) => ({
    id: `nav-${n.href}`,
    label: `Ir a ${n.label}`,
    hint: `G ${n.key.toUpperCase()}`,
    group: 'Navegación',
    onSelect: () => go(n.href),
  }))
  const allActions: MidnightAction[] = [
    ...pageActions,
    ...navActions,
    { id: 'help', label: 'Ver atajos de teclado', hint: '?', group: 'Ayuda', onSelect: () => setHelpOpen(true) },
    { id: 'signout', label: 'Cerrar sesión', group: 'Cuenta', onSelect: signOut },
  ]
  const groups = Array.from(new Set(allActions.map((a) => a.group ?? 'Acciones')))

  const isActive = (href: string) => (href === '/d' ? pathname === '/d' : pathname.startsWith(href))

  return (
    <MidnightContext.Provider value={ctx}>
      <div className="flex min-h-screen flex-col md:h-screen md:flex-row md:overflow-hidden">
        {/* Sidebar */}
        <aside
          className="flex shrink-0 flex-col border-b border-[var(--m-border)] bg-[var(--m-panel)] md:w-[212px] md:border-b-0 md:border-r"
          aria-label="Navegación principal"
        >
          <div className="flex h-11 items-center gap-2 px-3">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--m-accent)] font-[family-name:var(--m-serif)] text-[13px] text-[var(--m-on-accent)]" aria-hidden>
              O
            </span>
            <span className="text-[14px] font-semibold">Opeflux</span>
            <span className="m-chip ml-auto">BOE</span>
          </div>

          <button
            onClick={() => setPaletteOpen(true)}
            className="m-btn mx-3 mb-2 hidden justify-between md:flex"
            aria-label="Abrir paleta de comandos"
          >
            <span>Buscar o ejecutar…</span>
            <Kbd>⌘K</Kbd>
          </button>

          <nav className="flex gap-0.5 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0">
            {NAV.map((n) => {
              const active = isActive(n.href)
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex h-7 items-center gap-2 whitespace-nowrap rounded-[5px] px-2 text-[13px] ${
                    active ? 'bg-[var(--m-selected)] text-[var(--m-text)]' : 'text-[var(--m-text-2)] hover:bg-[var(--m-hover)] hover:text-[var(--m-text)]'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={n.icon} />
                  </svg>
                  <span>{n.label}</span>
                  {n.href === '/d/matches' && pending !== null && pending > 0 && (
                    <span className="m-mono ml-auto text-[11px] text-[var(--m-text-3)]">{pending}</span>
                  )}
                  <span className="ml-auto hidden gap-0.5 opacity-0 group-hover:opacity-100 md:flex" aria-hidden>
                    {n.href !== '/d/matches' || pending === null || pending === 0 ? (
                      <>
                        <Kbd>G</Kbd>
                        <Kbd>{n.key.toUpperCase()}</Kbd>
                      </>
                    ) : null}
                  </span>
                </Link>
              )
            })}
          </nav>

          <div className="mt-auto hidden flex-col gap-1 border-t border-[var(--m-border)] p-3 md:flex">
            <button onClick={() => setHelpOpen(true)} className="m-btn m-btn-ghost justify-between px-1">
              <span>Atajos de teclado</span>
              <Kbd>?</Kbd>
            </button>
            <div className="flex items-center gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--m-border-strong)] text-[10px] font-medium text-[var(--m-text-2)]">
                {initials(user.fullName, user.email)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px]">{user.fullName ?? user.email}</span>
                <span className="block text-[11px] text-[var(--m-text-3)]">{user.role === 'admin' ? 'Administrador' : 'Equipo'}</span>
              </span>
              <button onClick={signOut} className="m-btn m-btn-ghost px-1.5" title="Cerrar sesión">
                Salir
              </button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col md:overflow-hidden">
          {demoData && (
            <div role="status" className="flex shrink-0 items-center gap-2 border-b border-[var(--m-border)] bg-[var(--m-accent-soft)] px-4 py-1.5 text-[12px] text-[var(--m-text)]">
              <span className="m-chip">DEMO</span>
              Datos de demostración: la base de datos no está conectada. Los cambios se conservan solo mientras el servidor siga en marcha.
            </div>
          )}
          <main id="main-content" className="flex min-h-0 flex-1 flex-col md:overflow-hidden">
            {children}
          </main>
        </div>
      </div>

      {/* Command palette */}
      {paletteOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-[#1b1915]/40 p-4 pt-[14vh]" onMouseDown={() => setPaletteOpen(false)}>
          <Command
            label="Paleta de comandos"
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                setPaletteOpen(false)
              }
            }}
            className="w-full max-w-[560px] overflow-hidden rounded-lg border border-[var(--m-border-strong)] bg-[var(--m-panel)]"
          >
            <Command.Input
              autoFocus
              placeholder="Escribe un comando o busca…"
              className="h-11 w-full border-b border-[var(--m-border)] bg-transparent px-4 text-[14px] text-[var(--m-text)] outline-none placeholder:text-[var(--m-text-3)]"
            />
            <Command.List className="max-h-[320px] overflow-y-auto p-1.5">
              <Command.Empty className="px-3 py-6 text-center text-[12px] text-[var(--m-text-3)]">Sin resultados</Command.Empty>
              {groups.map((g) => (
                <Command.Group
                  key={g}
                  heading={g}
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:text-[var(--m-text-3)]"
                >
                  {allActions
                    .filter((a) => (a.group ?? 'Acciones') === g)
                    .map((a) => (
                      <Command.Item
                        key={a.id}
                        value={`${a.label} ${a.id}`}
                        onSelect={() => {
                          setPaletteOpen(false)
                          a.onSelect()
                        }}
                        className="flex h-8 cursor-pointer items-center justify-between rounded-[5px] px-2 text-[13px] text-[var(--m-text-2)] data-[selected=true]:bg-[var(--m-selected)] data-[selected=true]:text-[var(--m-text)]"
                      >
                        <span>{a.label}</span>
                        {a.hint && (
                          <span className="flex gap-0.5">
                            {a.hint.split(' ').map((h, i) => (
                              <Kbd key={i}>{h}</Kbd>
                            ))}
                          </span>
                        )}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>
            <div className="flex items-center gap-3 border-t border-[var(--m-border)] px-3 py-2 text-[11px] text-[var(--m-text-3)]">
              <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navegar</span>
              <span className="flex items-center gap-1"><Kbd>↵</Kbd> ejecutar</span>
              <span className="ml-auto flex items-center gap-1"><Kbd>Esc</Kbd> cerrar</span>
            </div>
          </Command>
        </div>
      )}

      {/* Shortcut help */}
      {helpOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1b1915]/40 p-4" role="dialog" aria-label="Atajos de teclado" onMouseDown={() => setHelpOpen(false)}>
          <div className="w-full max-w-md rounded-lg border border-[var(--m-border-strong)] bg-[var(--m-panel)]" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex h-11 items-center justify-between border-b border-[var(--m-border)] px-4">
              <h2 className="m-serif text-[17px] font-medium">Atajos de teclado</h2>
              <button onClick={() => setHelpOpen(false)} className="m-btn m-btn-ghost">
                Cerrar <Kbd>Esc</Kbd>
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-4">
              <p className="mb-3 text-[12px] text-[var(--m-text-3)]">Todo se puede hacer también con el ratón; el teclado solo acelera.</p>
              {SHORTCUTS.map((g) => (
                <div key={g.group} className="mb-4">
                  <p className="m-label mb-1.5">{g.group}</p>
                  {g.items.map((s) => (
                    <div key={s.label} className="m-row flex h-8 items-center justify-between">
                      <span className="text-[13px] text-[var(--m-text-2)]">{s.label}</span>
                      <span className="flex gap-1">{s.keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </MidnightContext.Provider>
  )
}
