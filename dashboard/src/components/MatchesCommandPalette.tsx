'use client'

import { Command } from 'cmdk'

export interface PaletteAction {
  id: string
  label: string
  hint?: string
  onSelect: () => void
}

export const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'J / K', label: 'Siguiente / anterior expediente' },
  { keys: 'Enter', label: 'Abrir expediente' },
  { keys: '1', label: 'Estado: pendiente' },
  { keys: '2', label: 'Estado: en curso' },
  { keys: '3', label: 'Estado: completada' },
  { keys: '4', label: 'Estado: descartada' },
  { keys: 'H', label: 'Posponer · recordar el viernes' },
  { keys: '⌘K / Ctrl+K', label: 'Paleta de comandos' },
  { keys: '?', label: 'Esta ayuda' },
  { keys: 'Esc', label: 'Cerrar' },
]

function Backdrop({ onClose }: { onClose: () => void }) {
  return <div className="absolute inset-0 bg-bg-primary/80 backdrop-blur-sm" onClick={onClose} />
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean
  onClose: () => void
  actions: PaletteAction[]
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[15vh]">
      <Backdrop onClose={onClose} />
      <Command
        label="Paleta de comandos"
        className="relative w-full max-w-xl border border-line bg-bg-elevated shadow-warm"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
      >
        <Command.Input
          autoFocus
          placeholder="Escribe qué quieres hacer…"
          className="w-full border-b border-line bg-transparent p-4 font-sans text-sm text-text-primary placeholder-text-muted outline-none"
        />
        <Command.List className="max-h-80 overflow-y-auto">
          <Command.Empty className="p-4 font-sans text-xs font-bold text-text-secondary">
            Sin resultados
          </Command.Empty>
          {actions.map((a) => (
            <Command.Item
              key={a.id}
              value={a.label}
              onSelect={() => {
                onClose()
                a.onSelect()
              }}
              className="flex cursor-pointer items-center justify-between border-b border-border-light px-4 py-3 font-sans text-xs font-bold text-text-secondary data-[selected=true]:bg-bg-secondary data-[selected=true]:text-text-primary"
            >
              <span>{a.label}</span>
              {a.hint && <span className="border border-border-light px-1.5 py-0.5 text-xs text-text-muted">{a.hint}</span>}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </div>
  )
}

export function ShortcutOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-label="Atajos de teclado">
      <Backdrop onClose={onClose} />
      <div className="relative w-full max-w-md border border-line bg-bg-elevated shadow-warm">
        <div className="flex items-center justify-between border-b border-line bg-bg-primary p-4">
          <h2 className="font-display text-2xl font-bold ">Atajos de teclado</h2>
          <button
            onClick={onClose}
            className="cursor-pointer border border-transparent px-2 font-sans text-xs font-bold hover:border-terracotta"
          >
            Cerrar
          </button>
        </div>
        <ul className="divide-y divide-border-light">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="flex items-center justify-between gap-4 px-4 py-2">
              <span className="font-sans text-sm text-text-secondary">{s.label}</span>
              <kbd className="whitespace-nowrap border border-line bg-bg-primary px-2 py-0.5 font-sans text-xs font-bold">
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
