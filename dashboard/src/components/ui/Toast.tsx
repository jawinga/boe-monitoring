'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import s from './ui.module.css'
import { cx, type Tone } from './cx'

interface ToastInput {
  title: string
  text?: string
  tone?: Tone
  /** ms; default 5000. 0 = stays until dismissed. */
  duration?: number
}
interface ToastItem extends ToastInput { id: number }

const Ctx = createContext<((t: ToastInput) => void) | null>(null)

/** Mount once near the root of a page tree. Announces via role=status. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const next = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    setItems((cur) => cur.filter((t) => t.id !== id))
    const t = timers.current.get(id)
    if (t) { clearTimeout(t); timers.current.delete(id) }
  }, [])

  const push = useCallback((t: ToastInput) => {
    const id = next.current++
    setItems((cur) => [...cur.slice(-3), { ...t, id }])
    const d = t.duration ?? 5000
    if (d > 0) timers.current.set(id, setTimeout(() => dismiss(id), d))
  }, [dismiss])

  useEffect(() => {
    const m = timers.current
    return () => { m.forEach(clearTimeout); m.clear() }
  }, [])

  const value = useMemo(() => push, [push])

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={s.toasts} role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx(s.toast, s[`t-${t.tone ?? 'neutral'}`])}>
            <div className={s.toastBody}>
              <p className={s.toastTitle}>{t.title}</p>
              {t.text && <p className={s.toastText}>{t.text}</p>}
            </div>
            <button type="button" className={s.close} onClick={() => dismiss(t.id)} aria-label="Cerrar aviso">
              <span aria-hidden="true">✕</span>
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): (t: ToastInput) => void {
  const c = useContext(Ctx)
  if (!c) throw new Error('useToast must be used inside <ToastProvider>')
  return c
}
