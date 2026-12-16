'use client'

import { useEffect, useId, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import s from './ui.module.css'
import { cx } from './cx'
import { Kbd } from './Misc'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** Buttons row. */
  footer?: ReactNode
  wide?: boolean
  /** Element to focus on open (default: element with data-autofocus, else first focusable). */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Element to focus on close (default: the element focused before opening). */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/** Modal: focus trap, Esc, backdrop click, scroll lock, focus return. */
export function Dialog({ open, onClose, title, description, children, footer, wide, initialFocusRef, returnFocusRef }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null)
  const prevFocus = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    prevFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const el =
      initialFocusRef?.current ??
      ref.current?.querySelector<HTMLElement>('[data-autofocus]') ??
      ref.current?.querySelector<HTMLElement>(FOCUSABLE)
    el?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      const back = returnFocusRef?.current ?? prevFocus.current
      back?.focus()
    }
    // Only re-run when opening/closing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open || typeof document === 'undefined') return null

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onCloseRef.current()
      return
    }
    if (e.key !== 'Tab') return
    const nodes = ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
    if (!nodes || nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return createPortal(
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cx(s.dialog, wide && s.wide)}
        onKeyDown={onKeyDown}
      >
        <div className={s.dialogHead}>
          <div>
            <h2 id={titleId} className={s.dialogTitle}>{title}</h2>
            {description && <p id={descId} className={s.dialogDesc}>{description}</p>}
          </div>
          <button type="button" className={s.close} onClick={onClose} aria-label="Cerrar">
            <Kbd aria-hidden="true">Esc</Kbd>
            <span aria-hidden="true">Cerrar</span>
          </button>
        </div>
        <div className={s.dialogBody}>{children}</div>
        {footer && <div className={s.dialogFoot}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
