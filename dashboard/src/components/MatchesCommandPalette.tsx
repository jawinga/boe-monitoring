'use client'

import { Command } from 'cmdk'
import { Dialog, Kbd } from '@/components/ui'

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

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean
  onClose: () => void
  actions: PaletteAction[]
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Paleta de comandos" description="Escribe para filtrar; Enter ejecuta el comando.">
      <Command label="Paleta de comandos" className="flex flex-col gap-2">
        <Command.Input
          data-autofocus
          aria-label="Escribe un comando"
          placeholder="Escribe un comando…"
          className="min-h-11 w-full rounded-md border border-control bg-surface px-3 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
        <Command.List className="max-h-72 overflow-y-auto rounded-md border border-rule bg-surface">
          <Command.Empty className="p-4 text-sm text-ink-2">Sin resultados</Command.Empty>
          {actions.map((a) => (
            <Command.Item
              key={a.id}
              value={a.label}
              onSelect={() => {
                onClose()
                a.onSelect()
              }}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-b border-rule px-3 py-2 text-sm text-ink-2 last:border-b-0 data-[selected=true]:bg-bg-sunken data-[selected=true]:text-ink"
            >
              <span>{a.label}</span>
              {a.hint && <Kbd aria-hidden="true">{a.hint}</Kbd>}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </Dialog>
  )
}

export function ShortcutOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Atajos de teclado">
      <ul className="divide-y divide-rule">
        {SHORTCUTS.map((s) => (
          <li key={s.keys} className="flex items-center justify-between gap-4 py-2">
            <span className="text-sm text-ink-2">{s.label}</span>
            <Kbd className="whitespace-nowrap">{s.keys}</Kbd>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
