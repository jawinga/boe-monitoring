'use client'

import { createContext, useContext, useEffect, useRef } from 'react'

export interface MidnightAction {
  id: string
  label: string
  hint?: string
  group?: string
  onSelect: () => void
}

export interface MidnightContextValue {
  /** Page-level actions shown in ⌘K above the global navigation actions. */
  setPageActions: (actions: MidnightAction[]) => void
  openPalette: () => void
  openHelp: () => void
  paletteOpen: boolean
  helpOpen: boolean
}

export const MidnightContext = createContext<MidnightContextValue | null>(null)

export function useMidnight(): MidnightContextValue {
  const ctx = useContext(MidnightContext)
  if (!ctx) throw new Error('useMidnight must be used inside <Shell>')
  return ctx
}

/** Registers actions for ⌘K while the calling page is mounted. */
export function usePageActions(actions: MidnightAction[]) {
  const { setPageActions } = useMidnight()
  const ref = useRef(actions)
  ref.current = actions
  // Re-register on every render so closures stay fresh; cleared on unmount.
  useEffect(() => {
    setPageActions(ref.current)
  })
  useEffect(() => () => setPageActions([]), [setPageActions])
}
