'use client'

export type MatchesView = 'normativa' | 'ayudas'

export default function MatchesViewTabs({
  view,
  onChange,
}: {
  view: MatchesView
  onChange: (view: MatchesView) => void
}) {
  const tabs: { value: MatchesView; label: string }[] = [
    { value: 'normativa', label: 'Normativa' },
    { value: 'ayudas', label: 'Ayudas' },
  ]
  return (
    <div role="tablist" aria-label="Tipo de expediente" className="mb-6 flex gap-2">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={view === t.value}
          onClick={() => onChange(t.value)}
          className={`font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-1.5 border cursor-pointer transition-colors ${
            view === t.value
              ? 'bg-text-primary text-bg-elevated border-text-primary'
              : 'border-border-light text-text-secondary hover:border-text-primary'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
