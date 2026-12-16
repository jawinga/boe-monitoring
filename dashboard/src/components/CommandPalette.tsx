'use client'

import { fetchMatchPage } from '@/lib/matches-client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { fold, STATUS_LABELS } from '@/lib/triage'
import type { ClientMatch } from '@/lib/mock-data'

interface Command {
  id: string
  label: string
  hint?: string
  group: 'Ir a' | 'Vistas' | 'Acciones' | 'Cliente / acción'
  href: string
}

const STATIC_COMMANDS: Command[] = [
  { id: 'go-home', label: 'Resumen del día', group: 'Ir a', href: '/' },
  { id: 'go-matches', label: 'Acciones', group: 'Ir a', href: '/matches' },
  { id: 'go-reg', label: 'Archivo normativo', group: 'Ir a', href: '/regulatory' },
  { id: 'go-clients', label: 'Clientes', group: 'Ir a', href: '/clients' },
  { id: 'view-mine', label: 'Mis acciones', group: 'Vistas', href: '/matches?view=mis-acciones' },
  { id: 'view-pending', label: `Acciones ${STATUS_LABELS.pendiente.toLowerCase()}s`, group: 'Vistas', href: '/matches?view=pendientes' },
  { id: 'view-overdue', label: 'Acciones vencidas', group: 'Vistas', href: '/matches?view=vencidas' },
  { id: 'view-high', label: 'Prioridad alta', group: 'Vistas', href: '/matches?view=alta' },
  { id: 'view-snoozed', label: 'Aplazadas', group: 'Vistas', href: '/matches?view=aplazadas' },
  { id: 'new-client', label: 'Nuevo cliente', group: 'Acciones', href: '/clients?nuevo=1' },
]

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const [matches, setMatches] = useState<ClientMatch[] | null>(null)
  const [error, setError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    document.body.dataset.palette = 'open'
    setQuery('')
    setCursor(0)
    setTimeout(() => inputRef.current?.focus(), 0)
    let cancelled = false
    setError(false)
    return () => {
      delete document.body.dataset.palette
    }
  }, [open])

  // Server-side search (the API paginates, so we never hold the full list)
  useEffect(() => {
    const term = query.trim()
    if (!open || term.length < 2) {
      setMatches(null)
      setError(false)
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetchMatchPage(new URLSearchParams({ q: term, limit: '8' }), ctrl.signal)
        .then((d) => { setMatches(d.items); setError(false) })
        .catch((e) => { if (e?.name !== 'AbortError') setError(true) })
    }, 200)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [open, query])

  const results = useMemo<Command[]>(() => {
    const q = fold(query)
    const cmds = STATIC_COMMANDS.filter((c) => !q || fold(c.label).includes(q))
    const found: Command[] = q && matches
      ? matches
          .slice(0, 8)
          .map((m) => ({
            id: `m-${m.id}`,
            label: m.clientName,
            hint: m.regulatoryTitle,
            group: 'Cliente / acción' as const,
            href: `/matches?match=${m.id}`,
          }))
      : []
    return [...cmds, ...found]
  }, [query, matches])

  useEffect(() => setCursor(0), [query])

  function run(cmd: Command | undefined) {
    if (!cmd) return
    onClose()
    router.push(cmd.href)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-4 pt-[12vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          else if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(results.length - 1, c + 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)) }
          else if (e.key === 'Enter') { e.preventDefault(); run(results[cursor]) }
        }}
        className="w-full max-w-xl overflow-hidden rounded-xl rounded-lg border border-border-light bg-bg-primary"
      >
        <label htmlFor="palette-input" className="sr-only">Buscar comandos, clientes o acciones</label>
        <input
          id="palette-input"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ir a… o buscar cliente, CIF, disposición"
          className="w-full border-b border-border-light bg-transparent px-4 py-3 font-sans text-[14px] outline-none placeholder:text-text-muted"
        />
        <ul role="listbox" className="max-h-[50vh] overflow-y-auto">
          {results.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === cursor}>
              <button
                type="button"
                onClick={() => run(c)}
                onMouseEnter={() => setCursor(i)}
                className={`flex w-full items-baseline gap-3 px-4 py-2 text-left cursor-pointer ${i === cursor ? 'border-l-2 border-l-accent bg-bg-secondary text-text-primary' : 'border-l-2 border-l-transparent'}`}
              >
                <span className={`w-28 shrink-0 font-mono text-[10px]  tracking-normal ${'text-text-muted'}`}>{c.group}</span>
                <span className="min-w-0 flex-1 truncate font-sans text-sm font-medium">{c.label}</span>
                {c.hint && <span className="hidden max-w-[40%] truncate font-sans text-xs opacity-70 sm:block">{c.hint}</span>}
              </button>
            </li>
          ))}
          {results.length === 0 && !error && (
            <li className="px-4 py-6 text-center font-sans text-sm text-text-secondary">
              {query.trim().length >= 2 && matches === null ? 'Buscando…' : 'Sin resultados.'}
            </li>
          )}
        </ul>
        {error && (
          <p role="alert" className="border-t border-accent-danger bg-accent-danger-bg px-4 py-2 font-sans text-xs text-accent-danger">
            No se han podido cargar las acciones para la búsqueda. Los comandos de navegación siguen disponibles.
          </p>
        )}
        <p className="border-t border-border-light bg-bg-primary px-4 py-1.5 font-mono text-[10px]  tracking-normal text-text-muted">
          ↑↓ elegir · Intro abrir · Esc cerrar
        </p>
      </div>
    </div>
  )
}
