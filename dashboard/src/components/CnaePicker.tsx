'use client'

import { useId, useMemo, useState } from 'react'
import { cnaeTitle, isKnownCnae, normalizeCnae, searchCnae } from '@/lib/cnae'

interface CnaePickerProps {
  value: string[]
  onChange: (codes: string[]) => void
}

/** Searchable multi-select: type an activity ("hostelería") or a code ("5611"). */
export default function CnaePicker({ value, onChange }: CnaePickerProps) {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = useMemo(
    () => searchCnae(query).filter((e) => !value.includes(e.code)),
    [query, value]
  )

  function add(code: string) {
    if (!value.includes(code)) onChange([...value, code])
    setQuery('')
    setActive(0)
  }

  function remove(code: string) {
    onChange(value.filter((c) => c !== code))
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (results[active]) add(results[active].code)
      else {
        const code = normalizeCnae(query)
        if (code) add(code)
      }
    } else if (e.key === 'Backspace' && !query && value.length > 0) {
      remove(value[value.length - 1])
    }
  }

  return (
    <div>
      <label className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1" htmlFor={`${listId}-input`}>
        Actividad (CNAE)
      </label>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2 mb-2" aria-label="Actividades seleccionadas">
          {value.map((code) => (
            <li key={code} className="flex items-center border border-border-heavy bg-bg-elevated text-xs">
              <span className="px-2 py-1">
                <span className="font-mono font-bold">{code}</span>
                <span className="font-sans text-text-secondary ml-2">
                  {cnaeTitle(code) ?? 'Código no reconocido en CNAE-2025'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => remove(code)}
                aria-label={`Quitar ${code}`}
                className="px-2 py-1 border-l border-border-heavy hover:bg-text-primary hover:text-bg-elevated cursor-pointer"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0) }}
          onKeyDown={onKeyDown}
          placeholder="Escribe una actividad (hostelería) o un código (5611)"
          className="w-full bg-bg-elevated border border-border-light focus:border-border-heavy p-2 font-sans text-sm outline-none transition-colors"
        />
        {results.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-10 left-0 right-0 top-full border border-border-heavy bg-bg-elevated max-h-56 overflow-y-auto shadow-[4px_4px_0_0_rgba(10,10,10,1)]"
          >
            {results.map((e, i) => (
              <li key={e.code} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onClick={() => add(e.code)}
                  className={`w-full text-left px-3 py-2 text-sm flex gap-3 cursor-pointer hover:bg-bg-secondary ${i === active ? 'bg-bg-secondary' : ''}`}
                >
                  <span className="font-mono font-bold">{e.code}</span>
                  <span className="font-sans">{e.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {query && results.length === 0 && (
        <p className="mt-1 font-sans text-xs text-text-secondary" role="status">
          {normalizeCnae(query)
            ? isKnownCnae(normalizeCnae(query)!)
              ? 'Ese código ya está añadido.'
              : 'Código no reconocido en CNAE-2025. Pulsa Intro para añadirlo igualmente.'
            : 'No hay actividades que coincidan. Prueba con otra palabra.'}
        </p>
      )}
    </div>
  )
}
