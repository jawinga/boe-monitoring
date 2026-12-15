'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PriorityBadge from '@/components/PriorityBadge'
import { CommandPalette, ShortcutOverlay, type PaletteAction } from '@/components/MatchesCommandPalette'
import type { ClientMatch } from '@/lib/mock-data'

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<ClientMatch['status'], string> = {
  pendiente:  'bg-accent-warning text-bg-elevated border-accent-warning',
  en_curso:   'bg-text-primary text-bg-elevated border-text-primary',
  completada: 'bg-bg-elevated text-text-primary border-border-heavy',
  descartada: 'bg-transparent text-text-muted border-border-light border-dashed',
}

const STATUS_LABELS: Record<ClientMatch['status'], string> = {
  pendiente:  'Pendiente',
  en_curso:   'En curso',
  completada: 'Completada',
  descartada: 'Descartada',
}

const ALL_STATUSES: ClientMatch['status'][] = ['pendiente', 'en_curso', 'completada', 'descartada']

type StatusFilter = 'all' | ClientMatch['status']
type PriorityFilter = 'all' | 'alta' | 'media' | 'baja' | 'informativa'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TODAY = new Date()
TODAY.setHours(0, 0, 0, 0)

function isOverdue(iso: string | null): boolean {
  return !!iso && new Date(iso) < TODAY
}

// Snooze ("recordar el viernes"): persisted per browser, resurfaces automatically.
const SNOOZE_KEY = 'boe.snoozedMatches'
const STATUS_BY_KEY: Record<string, ClientMatch['status']> = {
  '1': 'pendiente',
  '2': 'en_curso',
  '3': 'completada',
  '4': 'descartada',
}

function nextFriday(from = new Date()): Date {
  const d = new Date(from)
  d.setHours(8, 0, 0, 0)
  const add = ((5 - d.getDay() + 7) % 7) || 7
  d.setDate(d.getDate() + add)
  return d
}

function loadSnoozed(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ─── Status dropdown ──────────────────────────────────────────────────────────

function StatusSelect({
  matchId,
  currentStatus,
  onStatusChange,
}: {
  matchId: string
  currentStatus: ClientMatch['status']
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
}) {
  const [open, setOpen] = useState(false)
  const dropdownStyle = STATUS_STYLES[currentStatus]

  return (
    <div className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className={`font-mono text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 border flex items-center gap-1 cursor-pointer transition-colors ${dropdownStyle}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {STATUS_LABELS[currentStatus]}
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setOpen(false) }} />
          <div
            className="absolute right-0 top-full z-50 mt-1 w-32 border-2 border-border-heavy bg-bg-elevated shadow-[4px_4px_0_0_rgba(10,10,10,1)] divide-y divide-border-light"
            role="listbox"
          >
            {ALL_STATUSES.map((status) => {
              const sStyle = STATUS_STYLES[status]
              const isActive = status === currentStatus
              return (
                <button
                  key={status}
                  role="option"
                  aria-selected={isActive}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!isActive) onStatusChange(matchId, status)
                    setOpen(false)
                  }}
                  className={`flex w-full px-3 py-2 text-[10px] font-mono uppercase font-bold tracking-widest cursor-pointer hover:bg-bg-secondary ${isActive ? 'bg-bg-secondary text-text-primary' : 'text-text-secondary'}`}
                >
                  {STATUS_LABELS[status]}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Match card ───────────────────────────────────────────────────────────────

function MatchCard({
  match,
  onStatusChange,
  onClick,
  onSnooze,
  focused,
  snoozed,
}: {
  match: ClientMatch
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onClick: () => void
  onSnooze: () => void
  focused: boolean
  snoozed: boolean
}) {
  const overdue = isOverdue(match.deadline) && match.status !== 'completada' && match.status !== 'descartada'

  return (
    <div 
      onClick={onClick}
      data-match-id={match.id}
      aria-current={focused ? 'true' : undefined}
      className={`${focused ? 'outline outline-4 outline-offset-4 outline-text-primary ' : ''}${snoozed ? 'opacity-60 ' : ''}cursor-pointer border-[2px] bg-bg-elevated flex flex-col justify-between transition-transform hover:-translate-y-1 ${overdue ? 'border-accent-danger shadow-[6px_6px_0_0_rgba(153,27,27,1)]' : 'border-border-heavy shadow-[6px_6px_0_0_rgba(10,10,10,1)]'}`}
    >
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
             <h3 className="font-serif text-2xl font-bold leading-tight uppercase line-clamp-2" title={match.clientName}>
              {match.clientName}
            </h3>
            <p className="font-mono text-sm border-b border-border-light inline-block pb-px mt-1">{match.clientCIF}</p>
          </div>
          <PriorityBadge priority={match.priority} />
        </div>

        <p className="mb-4 text-xs font-bold font-sans text-text-primary uppercase tracking-wide border-l-2 border-text-primary pl-2 bg-bg-primary p-2">
          {match.regulatoryTitle}
        </p>

        <p className="mb-6 text-sm font-sans text-text-secondary line-clamp-3 leading-relaxed">
          {match.requiredAction}
        </p>
      </div>

      <div className="grid grid-cols-3 border-t-2 border-border-heavy bg-bg-primary divide-x divide-border-light text-[10px] uppercase font-mono font-bold tracking-widest">
         <div className="p-2 flex flex-col justify-center items-center text-center">
            <span className="text-text-muted mb-1">RSP</span>
            <span className="text-text-primary truncate max-w-full" title={match.assignedTo}>{match.assignedTo.split(' ')[0]}</span>
         </div>
         <div className={`p-2 flex flex-col justify-center items-center text-center ${overdue ? 'bg-accent-danger text-bg-elevated' : ''}`}>
            <span className={overdue ? 'text-bg-elevated opacity-80 mb-1' : 'text-text-muted mb-1'}>PLAZO</span>
            <span className={overdue ? '' : 'text-text-primary'}>{formatDate(match.deadline)}</span>
         </div>
         <div className="p-2 flex flex-col gap-1 justify-center items-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={onSnooze}
              className="font-mono text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 border border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
              title="Recordar el viernes (H)"
            >
              {snoozed ? 'Reactivar' : 'Posponer'}
            </button>
            <StatusSelect
              matchId={match.id}
              currentStatus={match.status}
              onStatusChange={onStatusChange}
            />
         </div>
      </div>
    </div>
  )
}

// ─── Match Modal ──────────────────────────────────────────────────────────────

function buildClientEmail(match: ClientMatch): string {
  const parts = [
    `Asunto: ${match.regulatoryTitle}`,
    '',
    'Estimado cliente:',
    '',
    `Le informamos de una novedad normativa que puede afectar a ${match.clientName}: ${match.regulatoryTitle}.`,
  ]
  if (match.impactSummary) parts.push('', match.impactSummary)
  if (match.specificObligation) parts.push('', `Obligación: ${match.specificObligation}`)
  if (match.requiredAction) parts.push('', `Qué haremos / qué necesitamos: ${match.requiredAction}`)
  if (match.deadline) parts.push('', `Plazo: ${formatDate(match.deadline)}`)
  if (match.nonComplianceRisk) parts.push('', `Riesgo de incumplimiento: ${match.nonComplianceRisk}`)
  if (match.sourceUrl) parts.push('', `Más información: ${match.sourceUrl}`)
  parts.push('', 'Quedamos a su disposición para cualquier consulta.', '', 'Un saludo.')
  return parts.join('\n')
}

function MatchModal({
  match,
  onClose,
  onStatusChange,
  onSnooze,
}: {
  match: ClientMatch
  onClose: () => void
  onStatusChange: (matchId: string, newStatus: ClientMatch['status']) => void
  onSnooze: () => void
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = 'auto' }
  }, [])

  const [copied, setCopied] = useState(false)

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(buildClientEmail(match))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard unavailable
    }
  }

  if (!match) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-bg-primary/80 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-3xl border-[3px] border-border-heavy bg-bg-elevated shadow-[12px_12px_0_0_rgba(10,10,10,1)] flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-border-heavy p-6 bg-bg-primary">
          <div className="flex gap-4 items-center">
            <h2 className="font-serif text-3xl font-bold uppercase tracking-tight">{match.clientName}</h2>
            <PriorityBadge priority={match.priority} />
          </div>
          <button 
            onClick={onClose}
            className="p-2 border-2 border-transparent hover:border-text-primary transition-colors cursor-pointer"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div>
               <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-2 border-b border-border-light pb-2">Datos del Cliente</p>
               <p className="font-sans text-lg text-text-primary mb-1 font-bold">{match.clientName}</p>
               <p className="font-mono text-sm text-text-muted">CIF: {match.clientCIF}</p>
            </div>
            
            <div>
               <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-2 border-b border-border-light pb-2">Gestión</p>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                   <p className="font-mono text-xs text-text-muted mb-1">Responsable</p>
                   <p className="font-sans font-bold">{match.assignedTo}</p>
                 </div>
                 <div>
                   <p className="font-mono text-xs text-text-muted mb-1">Plazo Límite</p>
                   <p className="font-sans font-bold">{formatDate(match.deadline)}</p>
                 </div>
               </div>
            </div>
          </div>

          {match.impactSummary && (
            <div className="mb-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Por qué le afecta</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.impactSummary}</p>
            </div>
          )}

          {match.specificObligation && (
            <div className="mb-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Obligación Específica</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.specificObligation}</p>
            </div>
          )}

          <div className="mb-8">
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Normativa Aplicable</p>
             <div className="bg-bg-primary border-l-4 border-text-primary p-4">
                <p className="font-sans text-lg font-bold mb-2 uppercase">{match.regulatoryTitle}</p>
                {match.sourceUrl && (
                  <a
                    href={match.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] uppercase font-bold tracking-widest underline hover:text-text-secondary"
                  >
                    Ver en boe.es ↗
                  </a>
                )}
             </div>
          </div>

          <div>
             <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary font-bold mb-4 border-b border-border-light pb-2">Acción Requerida</p>
             <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">
               {match.requiredAction}
             </p>
          </div>

          {match.nonComplianceRisk && (
            <div className="mt-8">
              <p className="font-mono text-[10px] uppercase tracking-widest text-accent-danger font-bold mb-4 border-b border-border-light pb-2">Riesgo de Incumplimiento</p>
              <p className="font-sans text-base leading-relaxed text-text-primary whitespace-pre-wrap">{match.nonComplianceRisk}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t-[3px] border-border-heavy bg-bg-primary p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
           <div className="flex items-center gap-4 w-full sm:w-auto">
             <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">Estado Actual:</span>
             <StatusSelect matchId={match.id} currentStatus={match.status} onStatusChange={(id, st) => {
               onStatusChange(id, st);
               // Wait we could close if we want, but better keep it open maybe
             }} />
           </div>
           <button
             onClick={onSnooze}
             className="font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-1 border border-border-heavy text-text-primary hover:bg-bg-secondary cursor-pointer"
             title="Recordar el viernes (H)"
           >
             Posponer · viernes
           </button>
           <button
             onClick={copyEmail}
             className="font-mono text-[10px] uppercase font-bold tracking-widest px-3 py-2 border-2 border-border-heavy bg-text-primary text-bg-elevated cursor-pointer hover:bg-bg-elevated hover:text-text-primary transition-colors"
           >
             {copied ? 'Copiado ✓' : 'Copiar correo para el cliente'}
           </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const router = useRouter()
  const [matches, setMatches] = useState<ClientMatch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [search, setSearch] = useState('')
  const [selectedMatch, setSelectedMatch] = useState<ClientMatch | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [snoozed, setSnoozed] = useState<Record<string, string>>({})
  const [showSnoozed, setShowSnoozed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const loadMatches = useCallback(async () => {
    setError(false)
    try {
      const res = await fetch('/api/matches')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setMatches(Array.isArray(data) ? data : data.matches ?? [])
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  // Load snoozes and re-evaluate expiry every minute so items resurface on their own
  useEffect(() => {
    setSnoozed(loadSnoozed())
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])

  function isSnoozed(id: string): boolean {
    const until = snoozed[id]
    return !!until && new Date(until).getTime() > now
  }

  function persistSnoozed(next: Record<string, string>) {
    setSnoozed(next)
    try {
      localStorage.setItem(SNOOZE_KEY, JSON.stringify(next))
    } catch {
      // storage unavailable: snooze lasts for this session only
    }
  }

  // Deep links from the home page: ?status=pendiente and ?match=<id>
  const deepLinkApplied = useRef(false)
  useEffect(() => {
    if (deepLinkApplied.current || loading) return
    deepLinkApplied.current = true
    const params = new URLSearchParams(window.location.search)
    const status = params.get('status')
    if (status && (ALL_STATUSES as string[]).includes(status)) {
      setStatusFilter(status as ClientMatch['status'])
    }
    const matchId = params.get('match')
    const target = matchId ? matches.find((m) => m.id === matchId) : null
    if (target) {
      // Make sure the selected match is visible under the active filter
      if (status !== target.status) setStatusFilter('all')
      setSelectedMatch(target)
    }
  }, [loading, matches])

  // Status update handler
  async function handleStatusChange(matchId: string, newStatus: ClientMatch['status']) {
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, status: newStatus } : m))
    )

    try {
      const res = await fetch('/api/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: matchId, status: newStatus }),
      })

      if (!res.ok) {
        loadMatches()
      }
    } catch {
      loadMatches()
    }
  }

  // Filtering
  const filtered = matches.filter((m) => {
    const statusOk   = statusFilter   === 'all' || m.status   === statusFilter
    const priorityOk = priorityFilter === 'all' || m.priority === priorityFilter
    const searchOk   = !search ||
      m.clientName.toLowerCase().includes(search.toLowerCase()) ||
      m.clientCIF.toLowerCase().includes(search.toLowerCase()) ||
      m.regulatoryTitle.toLowerCase().includes(search.toLowerCase()) ||
      m.requiredAction.toLowerCase().includes(search.toLowerCase()) ||
      m.assignedTo.toLowerCase().includes(search.toLowerCase())

    return statusOk && priorityOk && searchOk
  })

  const snoozedCount = filtered.filter((m) => isSnoozed(m.id)).length
  const visible = showSnoozed ? filtered : filtered.filter((m) => !isSnoozed(m.id))

  function toggleSnooze(id: string) {
    const next = { ...snoozed }
    if (isSnoozed(id)) {
      delete next[id]
    } else {
      next[id] = nextFriday().toISOString()
      // Move focus to a neighbour since this card leaves the queue
      if (!showSnoozed && focusedId === id) {
        const i = visible.findIndex((m) => m.id === id)
        setFocusedId((visible[i + 1] ?? visible[i - 1])?.id ?? null)
      }
    }
    persistSnoozed(next)
    setNow(Date.now())
    if (selectedMatch?.id === id) setSelectedMatch(null)
  }

  function moveFocus(delta: number) {
    if (visible.length === 0) return
    const i = visible.findIndex((m) => m.id === focusedId)
    const next = i === -1 ? (delta > 0 ? 0 : visible.length - 1) : Math.min(visible.length - 1, Math.max(0, i + delta))
    setFocusedId(visible[next].id)
    document.querySelector(`[data-match-id="${visible[next].id}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  const targetId = selectedMatch?.id ?? focusedId

  // Global keyboard shortcuts — accelerants only; every action also has a button
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setHelpOpen(false)
        setPaletteOpen((o) => !o)
        return
      }
      if (e.key === 'Escape') {
        if (helpOpen) setHelpOpen(false)
        else if (selectedMatch) setSelectedMatch(null)
        return
      }
      if (paletteOpen || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return

      const key = e.key.toLowerCase()
      if (e.key === '?') {
        setHelpOpen((o) => !o)
      } else if (helpOpen) {
        return
      } else if (key === 'j' && !selectedMatch) {
        moveFocus(1)
      } else if (key === 'k' && !selectedMatch) {
        moveFocus(-1)
      } else if (key === 'enter' && focusedId && !selectedMatch && !(e.target as HTMLElement).closest('button')) {
        const m = visible.find((x) => x.id === focusedId)
        if (m) setSelectedMatch(m)
      } else if (key === 'h' && targetId) {
        toggleSnooze(targetId)
      } else if (STATUS_BY_KEY[e.key] && targetId) {
        handleStatusChange(targetId, STATUS_BY_KEY[e.key])
        if (selectedMatch) setSelectedMatch({ ...selectedMatch, status: STATUS_BY_KEY[e.key] })
      } else {
        return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const paletteActions: PaletteAction[] = [
    ...(targetId
      ? [
          ...ALL_STATUSES.map((s, i) => ({
            id: `status-${s}`,
            label: `Marcar como ${s.replace('_', ' ')}`,
            hint: String(i + 1),
            onSelect: () => handleStatusChange(targetId, s),
          })),
          { id: 'snooze', label: 'Posponer · recordar el viernes', hint: 'H', onSelect: () => toggleSnooze(targetId) },
        ]
      : []),
    { id: 'next', label: 'Siguiente expediente', hint: 'J', onSelect: () => moveFocus(1) },
    { id: 'prev', label: 'Anterior expediente', hint: 'K', onSelect: () => moveFocus(-1) },
    { id: 'toggle-snoozed', label: showSnoozed ? 'Ocultar pospuestas' : 'Mostrar pospuestas', onSelect: () => setShowSnoozed((v) => !v) },
    { id: 'help', label: 'Ver atajos de teclado', hint: '?', onSelect: () => setHelpOpen(true) },
    ...(['all', ...ALL_STATUSES] as StatusFilter[]).map((s) => ({
      id: `filter-${s}`,
      label: `Filtrar: ${s === 'all' ? 'todos' : s.replace('_', ' ')}`,
      onSelect: () => setStatusFilter(s),
    })),
  ]

  // Counts
  const pendingCount    = matches.filter((m) => m.status === 'pendiente').length
  const inProgressCount = matches.filter((m) => m.status === 'en_curso').length
  const completedCount  = matches.filter((m) => m.status === 'completada').length
  const overdueCount    = matches.filter((m) => isOverdue(m.deadline) && m.status !== 'completada' && m.status !== 'descartada').length

  const navUser = { email: '', fullName: null, role: 'member' as const }

  return (
    <main className="min-h-screen border-t-[8px] border-border-heavy bg-bg-primary">
      <Navbar user={navUser} />

      <div className="mx-auto max-w-[1200px] px-6 py-12">
        {/* Header */}
        <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between border-b-2 border-border-heavy pb-6 gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-3">
              Expedientes · Estado
            </p>
            <h1 className="font-serif text-5xl font-bold tracking-tight text-text-primary uppercase">
              Acciones y Tracking
            </h1>
          </div>
          <div className="flex items-center gap-4 border-l border-border-light pl-4 font-mono text-[10px] uppercase tracking-widest">
             <div className="text-right">
                <p className="text-text-secondary mb-1">Volumen</p>
                <p className="font-bold text-text-primary">{matches.length} {matches.length === 1 ? 'acción' : 'acciones'}</p>
             </div>
             {overdueCount > 0 && (
                <div className="text-right border-l border-border-light pl-4">
                  <p className="text-accent-danger mb-1 font-bold">ALERTA</p>
                  <p className="bg-accent-danger text-bg-elevated px-2 py-0.5">{overdueCount} VENCIDAS</p>
                </div>
             )}
          </div>
        </header>

        {/* Search & Filters */}
        <div className="mb-10 p-4 border border-border-heavy bg-bg-elevated gap-6 flex flex-col xl:flex-row xl:items-center justify-between">
           {/* Search */}
           <div className="font-mono text-sm w-full xl:w-2/5">
              <input
                type="text"
                placeholder="Buscar por cliente, CIF, disposición, acción o responsable"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-b-2 border-border-heavy bg-transparent py-2 placeholder-text-muted text-text-primary outline-none focus:border-text-primary transition-colors uppercase"
              />
           </div>

           {/* Filter buttons */}
           <div className="flex flex-col md:flex-row gap-6 xl:w-3/5 xl:justify-end">
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">ESTADO DE ACCIÓN</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'pendiente', 'en_curso', 'completada', 'descartada'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatusFilter(s)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${statusFilter === s ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {s === 'all' ? 'Todos' : STATUS_LABELS[s]}
                      </button>
                    ))}
                 </div>
              </div>
              <div className="flex flex-col gap-2">
                 <span className="font-mono text-[9px] uppercase tracking-widest text-text-secondary font-bold">NIVEL DE PRIORIDAD</span>
                 <div className="flex flex-wrap gap-2">
                    {(['all', 'alta', 'media', 'baja', 'informativa'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPriorityFilter(p)}
                        className={`font-mono text-[10px] uppercase font-bold px-2 py-1 border transition-colors ${priorityFilter === p ? 'bg-text-primary text-bg-elevated border-text-primary' : 'border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary'}`}
                      >
                        {p}
                      </button>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        {/* Dynamic Headers based on logic state */}
        {!loading && matches.length > 0 && (
           <div className="mb-8 p-4 border border-border-light bg-bg-primary flex flex-wrap gap-2 text-[10px] font-mono tracking-widest uppercase">
              <span className="font-bold border px-2 py-1 bg-accent-warning-bg border-accent-warning text-accent-warning">{pendingCount} Pendientes</span>
              <span className="font-bold border px-2 py-1 bg-text-primary text-bg-elevated border-text-primary">{inProgressCount} En Curso</span>
              <span className="font-bold border px-2 py-1 bg-bg-elevated text-text-primary border-border-heavy">{completedCount} Completadas</span>
              {snoozedCount > 0 && (
                <button
                  onClick={() => setShowSnoozed((v) => !v)}
                  className="font-bold border px-2 py-1 border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
                >
                  {snoozedCount} Pospuestas · {showSnoozed ? 'Ocultar' : 'Ver'}
                </button>
              )}
              <button
                onClick={() => setHelpOpen(true)}
                className="ml-auto font-bold border px-2 py-1 border-border-light text-text-secondary hover:border-text-primary hover:text-text-primary cursor-pointer"
              >
                ? Atajos
              </button>
           </div>
        )}

        {/* Content */}
        {loading ? (
           <div className="flex items-center justify-center py-32 font-mono text-sm uppercase tracking-widest animate-pulse border border-dashed border-border-heavy">
              Recuperando Acciones...
           </div>
        ) : error ? (
          <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-16 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent-danger font-bold mb-4">
              No se han podido cargar las acciones.
            </p>
            <button
              onClick={() => { setLoading(true); loadMatches() }}
              className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-accent-danger text-accent-danger hover:bg-accent-danger hover:text-bg-elevated transition-colors cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="border border-border-heavy p-16 text-center bg-bg-elevated">
            <p className="font-mono text-xs uppercase tracking-widest text-text-secondary font-bold mb-2">
              {matches.length === 0 ? 'NO HAY ACCIONES REGISTRADAS' : 'SIN RESULTADOS · EL REGISTRO NO ARROJA COINCIDENCIAS'}
            </p>
            {matches.length > 0 && (
              <>
                <p className="font-sans text-sm text-text-secondary mb-4">
                  Pruebe con otro término de búsqueda o amplíe los filtros de estado y prioridad.
                </p>
                <button
                  onClick={() => { setSearch(''); setStatusFilter('all'); setPriorityFilter('all') }}
                  className="font-mono text-[10px] uppercase font-bold px-4 py-2 border border-text-primary hover:bg-text-primary hover:text-bg-elevated transition-colors cursor-pointer"
                >
                  Limpiar filtros
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onStatusChange={handleStatusChange}
                onClick={() => { setFocusedId(match.id); setSelectedMatch(match) }}
                onSnooze={() => toggleSnooze(match.id)}
                focused={match.id === focusedId}
                snoozed={isSnoozed(match.id)}
              />
            ))}
          </div>
        )}
      </div>

      <Footer />

      {selectedMatch && (
        <MatchModal
          match={selectedMatch}
          onClose={() => setSelectedMatch(null)}
          onStatusChange={(id, st) => {
            handleStatusChange(id, st)
            setSelectedMatch((m) => (m && m.id === id ? { ...m, status: st } : m))
          }}
          onSnooze={() => toggleSnooze(selectedMatch.id)}
        />
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
      <ShortcutOverlay open={helpOpen} onClose={() => setHelpOpen(false)} />
    </main>
  )
}
