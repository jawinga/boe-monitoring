'use client'

import { useState } from 'react'
import type { ClientMatch } from '@/lib/mock-data'
import { buildClientEmail, draftAsText, mailtoHref } from '@/lib/portal'
import CopyButton from './CopyButton'

/** The drafted email for the client, editable before it is copied or opened in the mail app. */
export default function EmailDraft({ match }: { match: ClientMatch }) {
  const initial = buildClientEmail(match)
  const [subject, setSubject] = useState(initial.subject)
  const [body, setBody] = useState(initial.body)
  const draft = { subject, body }

  return (
    <div className="border-2 border-border-heavy bg-bg-elevated">
      <div className="border-b-2 border-border-heavy bg-bg-primary px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        Correo para el cliente · listo para reenviar
      </div>
      <div className="p-4">
        <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary" htmlFor={`subj-${match.id}`}>
          Asunto
        </label>
        <input
          id={`subj-${match.id}`}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="mb-4 w-full border-b-2 border-border-heavy bg-transparent py-1 font-sans text-sm font-bold outline-none"
        />
        <label className="block font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary" htmlFor={`body-${match.id}`}>
          Mensaje
        </label>
        <textarea
          id={`body-${match.id}`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={12}
          className="mt-1 w-full resize-y border border-border-light bg-bg-primary p-3 font-sans text-sm leading-relaxed outline-none focus:border-text-primary"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <CopyButton text={draftAsText(draft)} label="Copiar correo" />
          <a
            href={mailtoHref(draft)}
            className="border-2 border-border-heavy bg-bg-elevated px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest hover:bg-text-primary hover:text-bg-elevated"
          >
            Abrir en mi programa de correo
          </a>
        </div>
      </div>
    </div>
  )
}
