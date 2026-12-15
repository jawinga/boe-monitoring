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
    'rounded-full text-sm font-bold px-4 py-2 cursor-pointer transition-colors'
  const style =
    variant === 'solid'
      ? 'bg-brand text-white hover:bg-brand-deep'
      : 'bg-white text-brand-deep hover:bg-brand hover:text-white'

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
