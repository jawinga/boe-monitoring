'use client'

import { useState } from 'react'

/** Copies text to the clipboard and says so — or says it could not (never fails silently). */
export default function CopyButton({
  text,
  label,
  variant = 'solid',
}: {
  text: string
  label: string
  variant?: 'solid' | 'outline'
}) {
  const [state, setState] = useState<'idle' | 'ok' | 'error'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('ok')
    } catch {
      setState('error')
    }
    setTimeout(() => setState('idle'), 2500)
  }

  const base =
    'font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-2 border-2 border-border-heavy cursor-pointer transition-colors'
  const style =
    variant === 'solid'
      ? 'bg-text-primary text-bg-elevated hover:bg-bg-elevated hover:text-text-primary'
      : 'bg-bg-elevated text-text-primary hover:bg-text-primary hover:text-bg-elevated'

  return (
    <span className="inline-flex items-center gap-3">
      <button type="button" onClick={copy} className={`${base} ${style}`}>
        {state === 'ok' ? 'Copiado ✓' : label}
      </button>
      {state === 'error' && (
        <span role="alert" className="font-mono text-[10px] font-bold text-accent-danger">
          No se ha podido copiar. Seleccione el texto y cópielo a mano.
        </span>
      )}
    </span>
  )
}
