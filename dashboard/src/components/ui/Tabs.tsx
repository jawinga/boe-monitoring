'use client'

import { useRef } from 'react'
import type { ReactNode } from 'react'
import s from './ui.module.css'
import { cx } from './cx'

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  /** id of the panel this tab controls. */
  panelId?: string
}

/** Tab list with roving tabindex + arrow keys. The consumer renders the panel (role="tabpanel", aria-labelledby={`tab-${value}`}). */
export function Tabs<T extends string>({ items, value, onChange, label, className }: {
  items: TabItem<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  function onKey(e: React.KeyboardEvent, i: number) {
    let n = i
    if (e.key === 'ArrowRight') n = (i + 1) % items.length
    else if (e.key === 'ArrowLeft') n = (i - 1 + items.length) % items.length
    else if (e.key === 'Home') n = 0
    else if (e.key === 'End') n = items.length - 1
    else return
    e.preventDefault()
    onChange(items[n].value)
    refs.current[n]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className={cx(s.tabs, className)}>
      {items.map((t, i) => (
        <button
          key={t.value}
          ref={(el) => { refs.current[i] = el }}
          id={`tab-${t.value}`}
          role="tab"
          type="button"
          aria-selected={t.value === value}
          aria-controls={t.panelId}
          tabIndex={t.value === value ? 0 : -1}
          className={s.tab}
          onClick={() => onChange(t.value)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** Compact either/or switch (filters, view modes). Buttons with aria-pressed. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: {
  options: Array<{ value: T; label: ReactNode }>
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cx(s.seg, className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
