'use client'

import Link from 'next/link'
import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RegulatoryItem } from '@/lib/mock-data'
import type { ClientProfile } from '@/lib/queries'
import {
  BUCKET_LABEL,
  askPortfolio,
  bucketOf,
  deadlinePhrase,
  nextBoeLabel,
  shortDate,
  type Deliverable,
  type HorizonBucket,
} from '@/lib/outbox'

type Outcome = 'aprobado' | 'no_aplica'

const OUTCOME_STATUS: Record<Outcome, 'completada' | 'descartada'> = {
  aprobado: 'completada',
  no_aplica: 'descartada',
}

const STAMP_LABEL: Record<Outcome, string> = { aprobado: 'Aprobado', no_aplica: 'No aplica' }

interface Props {
  deliverables: Deliverable[]
  clients: ClientProfile[]
  regulations: RegulatoryItem[]
  totalClients: number
  boeItemsToday: number
  affectingToday: number
  dateLine: string
  firstName: string | null
  lastSyncAt: string | null
  demo: boolean
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

async function persist(matchId: string, status: string): Promise<boolean> {
  try {
    const res = await fetch('/api/matches', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: matchId, status }),
    })
    return res.ok
  } catch {
    return false
  }
}

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

export default function Mesa(props: Props) {
  const { deliverables, demo } = props
  const byId = useMemo(() => new Map(deliverables.map((d) => [d.matchId, d])), [deliverables])

  const [order, setOrder] = useState<string[]>(() => deliverables.map((d) => d.matchId))
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [history, setHistory] = useState<string[]>([])
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState(false)
  const [stamp, setStamp] = useState<Outcome | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [askOpen, setAskOpen] = useState(false)

  const remaining = order.filter((id) => !outcomes[id])
  const current = remaining[0] ? byId.get(remaining[0]) ?? null : null
  const upcoming = remaining.slice(1, 4).map((id) => byId.get(id)!).filter(Boolean)
  const decided = Object.values(outcomes)
  const approvedCount = decided.filter((o) => o === 'aprobado').length
  const dismissedCount = decided.filter((o) => o === 'no_aplica').length

  const open = remaining.map((id) => byId.get(id)!).filter(Boolean)
  const openClients = new Set(open.map((d) => d.clientCIF.toUpperCase())).size
  const dueThisWeek = open.filter((d) => d.daysLeft !== null && d.daysLeft <= 7).length
  const minutes = open.reduce((n, d) => n + d.minutes, 0)

  const bodyOf = useCallback((d: Deliverable) => drafts[d.matchId] ?? d.emailBody, [drafts])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 3600)
    return () => clearTimeout(t)
  }, [notice])

  const decide = useCallback(
    async (outcome: Outcome) => {
      if (!current || stamp) return
      const d = current
      if (outcome === 'aprobado') {
        try {
          await navigator.clipboard.writeText(`Asunto: ${d.emailSubject}\n\n${bodyOf(d)}`)
        } catch {
          // Clipboard can be blocked; the draft is still visible and copyable.
        }
      }
      setStamp(outcome)
      setEditing(false)
      window.setTimeout(() => {
        setOutcomes((o) => ({ ...o, [d.matchId]: outcome }))
        setHistory((h) => [...h, d.matchId])
        setStamp(null)
        setNotice({
          kind: 'ok',
          text:
            outcome === 'aprobado'
              ? `Correo para ${d.clientName} copiado. Acción completada.`
              : `${d.clientName}: marcado como «no aplica».`,
        })
      }, 620)

      {
        const ok = await persist(d.matchId, OUTCOME_STATUS[outcome])
        if (!ok) {
          window.setTimeout(() => {
            setOutcomes((o) => {
              const next = { ...o }
              delete next[d.matchId]
              return next
            })
            setHistory((h) => h.filter((id) => id !== d.matchId))
            setOrder((o) => [d.matchId, ...o.filter((id) => id !== d.matchId)])
            setNotice({ kind: 'error', text: `No se ha podido guardar ${d.clientName}. Vuelve a intentarlo.` })
          }, 640)
        }
      }
    },
    [current, stamp, bodyOf],
  )

  const later = useCallback(() => {
    if (!current || stamp || remaining.length < 2) return
    setEditing(false)
    setOrder((o) => [...o.filter((id) => id !== current.matchId), current.matchId])
    // Leaving for later marks a pending action as "en curso" so the queue shows it is being handled.
    if (current.status === 'pendiente') {
      const id = current.matchId
      void persist(id, 'en_curso').then((ok) => {
        if (!ok) setNotice({ kind: 'error', text: 'No se ha podido guardar «para después».' })
      })
    }
  }, [current, stamp, remaining.length])

  const undo = useCallback(async () => {
    const last = history[history.length - 1]
    if (!last || stamp) return
    const d = byId.get(last)
    setHistory((h) => h.slice(0, -1))
    setOutcomes((o) => {
      const next = { ...o }
      delete next[last]
      return next
    })
    setOrder((o) => [last, ...o.filter((id) => id !== last)])
    if (d) {
      const ok = await persist(last, d.status)
      if (!ok) setNotice({ kind: 'error', text: 'No se ha podido deshacer en el servidor.' })
    }
  }, [history, stamp, byId])

  const bringToFront = useCallback((id: string) => {
    setEditing(false)
    setOrder((o) => [id, ...o.filter((x) => x !== id)])
    document.getElementById('mesa-desk')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // Deep link from the queue: /g?match=<id> puts that letter on the desk.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('match')
    if (id && byId.has(id)) bringToFront(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // The Ask panel owns the keyboard while it is open.
      if (askOpen) return
      if (isTyping(e.target)) {
        if (e.key === 'Escape') {
          setEditing(false)
          ;(e.target as HTMLElement).blur()
        }
        return
      }
      const k = e.key.toLowerCase()
      // Enter on a focused button or link belongs to that control.
      if (k === 'enter' && e.target instanceof HTMLElement && e.target.closest('button, a')) return
      if (k === 'enter' || k === 'a') { e.preventDefault(); void decide('aprobado') }
      else if (k === 'n') { e.preventDefault(); void decide('no_aplica') }
      else if (k === 'e') { e.preventDefault(); setEditing((v) => !v) }
      else if (k === 'l' || k === 'arrowright') { e.preventDefault(); later() }
      else if (k === 'z' || k === 'u') { e.preventDefault(); void undo() }
      else if (k === '/') { e.preventDefault(); setAskOpen(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [decide, later, undo, askOpen])

  return (
    <>
      <section className="mesa-wrap mesa-hero" aria-labelledby="mesa-title">
        <p className="mesa-kicker">
          <span>{props.dateLine}</span>
          <span aria-hidden>·</span>
          <span>
            BOE de hoy: {plural(props.boeItemsToday, 'disposición', 'disposiciones')}
            {props.affectingToday > 0 && <>, {props.affectingToday} te {props.affectingToday === 1 ? 'afecta' : 'afectan'}</>}
          </span>
          <span aria-hidden>·</span>
          <span>{props.lastSyncAt ? `sincronizado ${new Date(props.lastSyncAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : demo ? 'datos de demostración' : 'sin sincronización registrada'}</span>
        </p>
        <Headline
          id="mesa-title"
          total={deliverables.length}
          open={open.length}
          openClients={openClients}
          totalClients={props.totalClients}
          dueThisWeek={dueThisWeek}
          minutes={minutes}
          approved={approvedCount}
          dismissed={dismissedCount}
          boeItemsToday={props.boeItemsToday}
          firstName={props.firstName}
        />
        {demo && (
          <p className="mesa-demo" role="note">
            Modo demostración: lo que apruebes o descartes se refleja en la cola de acciones mientras el servidor siga en marcha, pero no se guarda en base de datos.
          </p>
        )}
      </section>

      <div className="mesa-wrap mesa-grid">
        <section id="mesa-desk" className="mesa-desk" aria-label="Correos listos para aprobar">
          {current ? (
            <>
              <div className="mesa-progress" aria-live="polite">
                <span>
                  {approvedCount + dismissedCount + 1} de {deliverables.length}
                </span>
                <span className="mesa-progress-bar" aria-hidden>
                  <span style={{ width: `${((approvedCount + dismissedCount) / Math.max(deliverables.length, 1)) * 100}%` }} />
                </span>
              </div>

              <div className="mesa-stack">
                {upcoming.length > 1 && <div className="mesa-sheet-under mesa-sheet-under-2" aria-hidden />}
                {upcoming.length > 0 && <div className="mesa-sheet-under mesa-sheet-under-1" aria-hidden />}
                <Letter
                  key={current.matchId}
                  d={current}
                  body={bodyOf(current)}
                  editing={editing}
                  stamp={stamp}
                  onEdit={() => setEditing((v) => !v)}
                  onBody={(text) => setDrafts((m) => ({ ...m, [current.matchId]: text }))}
                  onApprove={() => void decide('aprobado')}
                  onDismiss={() => void decide('no_aplica')}
                  onLater={later}
                  canLater={remaining.length > 1}
                />
              </div>

              <div className="mesa-under-actions">
                {history.length > 0 && (
                  <button type="button" className="mesa-link" onClick={() => void undo()}>
                    Deshacer <kbd>Z</kbd>
                  </button>
                )}
                {upcoming.length > 0 && (
                  <p className="mesa-next">
                    Después:{' '}
                    {upcoming.map((u, i) => (
                      <span key={u.matchId}>
                        {i > 0 && ', '}
                        <button type="button" className="mesa-link" onClick={() => bringToFront(u.matchId)}>
                          {u.clientName}
                        </button>
                      </span>
                    ))}
                    {remaining.length > 4 && ` y ${remaining.length - 4} más`}
                  </p>
                )}
              </div>
            </>
          ) : (
            <Finished
              total={deliverables.length}
              approved={approvedCount}
              dismissed={dismissedCount}
              canUndo={history.length > 0}
              onUndo={() => void undo()}
            />
          )}
        </section>

        <aside className="mesa-side">
          <Ask
            open={askOpen}
            onOpenChange={setAskOpen}
            clients={props.clients}
            regulations={props.regulations}
            deliverables={deliverables}
            openIds={new Set(remaining)}
            onOpen={(cif) => {
              const first = open.find((d) => d.clientCIF.toUpperCase() === cif.toUpperCase())
              if (first) bringToFront(first.matchId)
            }}
          />
          <Horizon items={open} currentId={current?.matchId ?? null} onPick={bringToFront} />
          <Shortcuts />
        </aside>
      </div>

      <div className="mesa-toast" role="status" aria-live="polite">
        {notice && <p className={notice.kind === 'error' ? 'is-error' : ''}>{notice.text}</p>}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------

function Headline(p: {
  id: string
  total: number
  open: number
  openClients: number
  totalClients: number
  dueThisWeek: number
  minutes: number
  approved: number
  dismissed: number
  boeItemsToday: number
  firstName: string | null
}) {
  if (p.total === 0) {
    return (
      <>
        <h1 id={p.id} className="mesa-headline">
          Hoy no hay nada que te afecte.
        </h1>
        <p className="mesa-sub">
          {p.boeItemsToday > 0
            ? `El BOE trae ${plural(p.boeItemsToday, 'disposición', 'disposiciones')} y ninguna toca a tus ${p.totalClients} clientes.`
            : `Ninguna norma pendiente toca a tus ${p.totalClients} clientes.`}{' '}
          Puedes cerrar esto.
        </p>
      </>
    )
  }
  if (p.open === 0) {
    return (
      <>
        <h1 id={p.id} className="mesa-headline">
          Has terminado{p.firstName ? `, ${p.firstName}` : ''}.
        </h1>
        <p className="mesa-sub">
          {plural(p.approved, 'correo aprobado', 'correos aprobados')}
          {p.dismissed > 0 && `, ${plural(p.dismissed, 'descartado', 'descartados')}`}. Próximo BOE {nextBoeLabel()}.
        </p>
      </>
    )
  }
  return (
    <>
      <h1 id={p.id} className="mesa-headline">
        <em>{p.open}</em> {p.open === 1 ? 'correo listo' : 'correos listos'} para{' '}
        {p.openClients === p.totalClients ? (
          <>
            tus <em>{p.totalClients}</em> clientes.
          </>
        ) : (
          <>
            <em>{p.openClients}</em> de tus {p.totalClients} {p.totalClients === 1 ? 'cliente' : 'clientes'}.
          </>
        )}
      </h1>
      <p className="mesa-sub">
        {p.dueThisWeek > 0 ? (
          <span className="mesa-sello-text">{plural(p.dueThisWeek, 'plazo vence', 'plazos vencen')} esta semana.</span>
        ) : (
          'Ningún plazo vence esta semana.'
        )}{' '}
        {p.minutes <= 1 ? 'Un minuto' : `Unos ${p.minutes} minutos`} para dejarlo hecho.
      </p>
    </>
  )
}

// ---------------------------------------------------------------------------

function DeadlineStamp({ d }: { d: Deliverable }) {
  if (!d.deadline) return <span className="mesa-stamp mesa-stamp-quiet">Sin plazo</span>
  const urgent = d.daysLeft !== null && d.daysLeft <= 7
  return (
    <span className={`mesa-stamp ${urgent ? '' : 'mesa-stamp-calm'}`} title={deadlinePhrase(d.daysLeft)}>
      <span className="mesa-stamp-top">{d.daysLeft !== null && d.daysLeft < 0 ? 'Venció' : 'Vence'}</span>
      <span className="mesa-stamp-date">{shortDate(d.deadline)}</span>
    </span>
  )
}

function Letter(p: {
  d: Deliverable
  body: string
  editing: boolean
  stamp: Outcome | null
  onEdit: () => void
  onBody: (text: string) => void
  onApprove: () => void
  onDismiss: () => void
  onLater: () => void
  canLater: boolean
}) {
  const { d } = p
  const mailto = `mailto:?subject=${encodeURIComponent(d.emailSubject)}&body=${encodeURIComponent(p.body)}`
  return (
    <article
      className={`mesa-sheet ${p.stamp ? `is-leaving is-${p.stamp}` : ''}`}
      aria-labelledby={`sheet-${d.matchId}`}
    >
      {p.stamp && (
        <div className={`mesa-big-stamp ${p.stamp === 'no_aplica' ? 'is-quiet' : ''}`} aria-hidden>
          {STAMP_LABEL[p.stamp]}
        </div>
      )}

      <header className="mesa-sheet-head">
        <div>
          <p className="mesa-eyebrow">
            Para <span className="mesa-mono">{d.clientCIF}</span>
            {d.clientProvince && <> · {d.clientProvince}</>}
          </p>
          <h2 id={`sheet-${d.matchId}`} className="mesa-client">
            {d.clientName}
          </h2>
        </div>
        <DeadlineStamp d={d} />
      </header>

      <div className="mesa-why">
        <p className="mesa-label">Por qué este cliente</p>
        {d.reasons.length > 0 ? (
          <ul className="mesa-reasons">
            {d.reasons.map((r) => (
              <li key={`${r.client}-${r.norma}`}>
                <span className="mesa-chip">{r.client}</span>
                <span className="mesa-arrow" aria-hidden>↔</span>
                <span className="mesa-reason-norma">{r.norma}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mesa-reason-none">Detectado por el análisis de impacto. No hay un dato del perfil que lo explique solo.</p>
        )}
        <p className="mesa-source">
          {d.regulationTitle}
          {d.boeRef && (
            <>
              {' '}·{' '}
              {d.boeLink ? (
                <a href={d.boeLink} target="_blank" rel="noopener noreferrer" className="mesa-mono">
                  {d.boeRef} ↗
                </a>
              ) : (
                <span className="mesa-mono">{d.boeRef}</span>
              )}
            </>
          )}
        </p>
      </div>

      <div className="mesa-letter">
        <p className="mesa-subject">
          <span className="mesa-label">Asunto</span> {d.emailSubject}
        </p>
        {p.editing ? (
          <textarea
            className="mesa-letter-edit"
            value={p.body}
            onChange={(e) => p.onBody(e.target.value)}
            rows={Math.min(22, p.body.split('\n').length + 2)}
            aria-label={`Borrador del correo para ${d.clientName}`}
            autoFocus
          />
        ) : (
          <div className="mesa-letter-body">{p.body}</div>
        )}
      </div>

      <p className="mesa-task">
        <span className="mesa-label">Tarea interna</span>
        <span>
          <strong>{d.assignee || 'Sin asignar'}</strong> — {d.action}
        </span>
      </p>

      <footer className="mesa-actions">
        <button type="button" className="mesa-btn mesa-btn-primary" onClick={p.onApprove} disabled={!!p.stamp}>
          Aprobar <kbd>↵</kbd>
        </button>
        <button type="button" className="mesa-btn" onClick={p.onEdit} disabled={!!p.stamp} aria-pressed={p.editing}>
          {p.editing ? 'Listo' : 'Editar'} <kbd>E</kbd>
        </button>
        <a className="mesa-btn" href={mailto}>
          Abrir en el correo
        </a>
        <span className="mesa-actions-spacer" />
        <button type="button" className="mesa-btn mesa-btn-ghost" onClick={p.onLater} disabled={!p.canLater || !!p.stamp}>
          Después <kbd>L</kbd>
        </button>
        <button type="button" className="mesa-btn mesa-btn-ghost" onClick={p.onDismiss} disabled={!!p.stamp}>
          No aplica <kbd>N</kbd>
        </button>
      </footer>
      <p className="mesa-fineprint">
        Aprobar copia el correo y marca la acción como completada. El envío directo al cliente llegará con el módulo de correo.
      </p>
    </article>
  )
}

function Finished(p: { total: number; approved: number; dismissed: number; canUndo: boolean; onUndo: () => void }) {
  return (
    <div className="mesa-finished">
      <div className="mesa-finished-stamp" aria-hidden>
        {p.total === 0 ? 'Al día' : 'Hecho'}
      </div>
      <p className="mesa-finished-title">
        {p.total === 0 ? 'Tu mesa está vacía.' : 'Mesa despejada.'}
      </p>
      <p className="mesa-finished-sub">
        {p.total === 0
          ? `Te avisaremos cuando el BOE toque a alguno de tus clientes. Próxima revisión ${nextBoeLabel()}.`
          : `${[p.approved > 0 && plural(p.approved, 'aprobado', 'aprobados'), p.dismissed > 0 && plural(p.dismissed, 'descartado', 'descartados')].filter(Boolean).join(', ')}. Próximo BOE ${nextBoeLabel()}.`}
      </p>
      <p className="mesa-finished-sub">
        <Link href="/d/matches" className="mesa-link">Ver la cola completa de acciones →</Link>
      </p>
      {p.canUndo && (
        <button type="button" className="mesa-link" onClick={p.onUndo}>
          Deshacer el último <kbd>Z</kbd>
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

const SUGGESTIONS = ['facturación electrónica', 'hostelería', 'nóminas', 'Cataluña', 'transporte']
const MAX_HITS = 12

function Ask(p: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clients: ClientProfile[]
  regulations: RegulatoryItem[]
  deliverables: Deliverable[]
  openIds: Set<string>
  onOpen: (cif: string) => void
}) {
  const [q, setQ] = useState('')
  const launcherRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  // Portal target: the themed .mesa root, so the panel escapes the sidebar's stacking context but keeps the CSS variables.
  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => { setHost(launcherRef.current?.closest<HTMLElement>('.mesa') ?? document.body) }, [])
  const { open, onOpenChange } = p

  const openKey = [...p.openIds].join(',')
  const answer = useMemo(
    () => askPortfolio(q, p.clients, p.regulations, p.deliverables, p.openIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, p.clients, p.regulations, p.deliverables, openKey],
  )
  const asked = answer.terms.length > 0

  // Focus the input on open, give focus back to the launcher on close, and
  // stop the page behind from scrolling while the panel is up.
  useEffect(() => {
    if (open) {
      wasOpen.current = true
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      const el = inputRef.current
      if (el) {
        el.focus()
        el.setSelectionRange(el.value.length, el.value.length)
      }
      return () => { document.body.style.overflow = prev }
    }
    if (wasOpen.current) {
      wasOpen.current = false
      launcherRef.current?.focus()
    }
  }, [open])

  function onDialogKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onOpenChange(false)
      return
    }
    if (e.key !== 'Tab') return
    // Keep Tab inside the panel.
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>('button, [href], textarea, [tabindex]:not([tabindex="-1"])')
    if (!nodes || nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  const shown = answer.hits.slice(0, MAX_HITS)

  return (
    <>
      {/* Compact launcher: looks like an input, behaves like a door to the big one. */}
      <section className="mesa-panel" aria-labelledby="ask-title">
        <h2 id="ask-title" className="mesa-panel-title">Pregunta a tu cartera</h2>
        <button
          ref={launcherRef}
          type="button"
          className="mesa-ask-launch"
          onClick={() => onOpenChange(true)}
          aria-haspopup="dialog"
        >
          <span className="mesa-ask-prefix" aria-hidden>¿A quién afecta</span>
          <span className={q.trim() ? 'mesa-ask-launch-q' : 'mesa-ask-launch-ph'}>
            {q.trim() || 'la facturación electrónica?'}
          </span>
          <kbd aria-hidden>/</kbd>
        </button>
        <div className="mesa-suggest">
          {SUGGESTIONS.slice(0, 4).map((s) => (
            <button
              key={s}
              type="button"
              className="mesa-chip mesa-chip-btn"
              onClick={() => { setQ(s); onOpenChange(true) }}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {open && host && createPortal(
        <div
          className="mesa-ask-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) onOpenChange(false) }}
        >
          <div
            ref={dialogRef}
            className="mesa-ask-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ask-dialog-title"
            onKeyDown={onDialogKey}
          >
            <div className="mesa-ask-head">
              <h2 id="ask-dialog-title" className="mesa-ask-dialog-title">Pregunta a tu cartera</h2>
              <button type="button" className="mesa-ask-close" onClick={() => onOpenChange(false)} aria-label="Cerrar">
                <kbd aria-hidden className="mesa-ask-esc">Esc</kbd>
                <span aria-hidden className="mesa-ask-close-txt">Cerrar</span>
              </button>
            </div>

            <form role="search" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="mesa-ask" className="sr-only">¿A quién afecta…?</label>
              <div className="mesa-ask mesa-ask-big">
                <span aria-hidden className="mesa-ask-prefix">¿A quién afecta</span>
                <textarea
                  id="mesa-ask"
                  ref={inputRef}
                  rows={1}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
                  placeholder="la facturación electrónica?"
                  autoComplete="off"
                />
                {q && (
                  <button
                    type="button"
                    className="mesa-ask-clear"
                    aria-label="Borrar pregunta"
                    onClick={() => { setQ(''); inputRef.current?.focus() }}
                  >
                    ×
                  </button>
                )}
              </div>
            </form>

            <div className="mesa-ask-body" aria-live="polite">
              {!asked ? (
                <>
                  <p className="mesa-ask-hint">
                    Escribe una norma, un sector, un convenio, una provincia o el nombre de un cliente. El resultado aparece mientras escribes.
                  </p>
                  <p className="mesa-ask-count">Prueba con</p>
                  <div className="mesa-suggest">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} type="button" className="mesa-chip mesa-chip-btn" onClick={() => { setQ(s); inputRef.current?.focus() }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              ) : shown.length === 0 ? (
                <p className="mesa-ask-empty">Ningún cliente coincide con «{q.trim()}». Prueba con una palabra más corta o un sector.</p>
              ) : (
                <>
                  <p className="mesa-ask-count">
                    {plural(answer.hits.length, 'cliente', 'clientes')}
                    {answer.hits.length > shown.length && ` · mostrando los ${shown.length} primeros`}
                  </p>
                  {answer.regulations.length > 0 && (
                    <p className="mesa-ask-regs">
                      Normas relacionadas: {answer.regulations.slice(0, 3).map((r) => r.title).join(' · ')}
                      {answer.regulations.length > 3 && ` y ${answer.regulations.length - 3} más`}
                    </p>
                  )}
                  <ul className="mesa-ask-list">
                    {shown.map((h) => (
                      <li key={h.clientCIF}>
                        <div className="mesa-ask-row">
                          <span className="mesa-ask-name">{h.clientName}</span>
                          {h.open > 0 ? (
                            <button
                              type="button"
                              className="mesa-link"
                              onClick={() => { p.onOpen(h.clientCIF); onOpenChange(false) }}
                            >
                              {plural(h.open, 'correo', 'correos')} →
                            </button>
                          ) : (
                            <span className="mesa-muted">sin pendientes</span>
                          )}
                        </div>
                        <p className="mesa-ask-why">{h.why.join(' · ')}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <p className="mesa-ask-foot">Busca palabras en los perfiles y en las normas asignadas. No usa IA.</p>
          </div>
        </div>,
        host,
      )}
    </>
  )
}

// ---------------------------------------------------------------------------

const BUCKET_ORDER: HorizonBucket[] = ['vencido', 'semana', 'mes', 'trimestre', 'despues', 'sin_plazo']

function Horizon(p: { items: Deliverable[]; currentId: string | null; onPick: (id: string) => void }) {
  const groups = BUCKET_ORDER.map((b) => ({
    bucket: b,
    items: p.items.filter((d) => bucketOf(d.daysLeft, d.deadline) === b).sort((a, z) => (a.daysLeft ?? 9e9) - (z.daysLeft ?? 9e9)),
  })).filter((g) => g.items.length > 0)

  return (
    <section className="mesa-panel" aria-labelledby="horizon-title">
      <h2 id="horizon-title" className="mesa-panel-title">Horizonte</h2>
      {groups.length === 0 ? (
        <p className="mesa-muted">Sin plazos abiertos.</p>
      ) : (
        <ol className="mesa-horizon">
          {groups.map((g) => (
            <li key={g.bucket} className={`mesa-bucket is-${g.bucket}`}>
              <p className="mesa-bucket-label">
                {BUCKET_LABEL[g.bucket]} <span>{g.items.length}</span>
              </p>
              <ul>
                {g.items.map((d) => (
                  <li key={d.matchId}>
                    <button
                      type="button"
                      className={`mesa-horizon-row ${d.matchId === p.currentId ? 'is-current' : ''}`}
                      onClick={() => p.onPick(d.matchId)}
                      aria-current={d.matchId === p.currentId ? 'true' : undefined}
                    >
                      <span className="mesa-horizon-date">{d.deadline ? shortDate(d.deadline) : '—'}</span>
                      <span className="mesa-horizon-what">
                        <span className="mesa-horizon-client">{d.clientName}</span>
                        <span className="mesa-horizon-reg">{d.regulationShort}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Shortcuts() {
  return (
    <p className="mesa-shortcuts">
      <kbd>↵</kbd> aprobar · <kbd>E</kbd> editar · <kbd>N</kbd> no aplica · <kbd>L</kbd> después · <kbd>Z</kbd> deshacer · <kbd>/</kbd> preguntar
    </p>
  )
}
