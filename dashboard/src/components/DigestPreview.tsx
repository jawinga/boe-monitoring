import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import { buildDigest, digestAsText, workloadLabel } from '@/lib/portal'
import CopyButton from './CopyButton'
import ClientAvatar from './ClientAvatar'

/**
 * In-app preview of the morning email: grouped by client, one line per open
 * action. Built from the same data as the queue — the figures are real.
 */
export default function DigestPreview({ matches, reviewed }: { matches: ClientMatch[]; reviewed: number | null }) {
  const digest = buildDigest(matches, reviewed)

  return (
    <div className="portal-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 bg-brand-soft px-6 py-4">
        <p className="font-bold text-brand-deep">✉ Así llegará el resumen de la mañana</p>
        <CopyButton text={digestAsText(digest)} label="Copiar resumen" variant="outline" />
      </div>
      <div className="p-6">
        <p className="text-sm text-text-muted">Asunto</p>
        <p className="mb-4 text-lg font-extrabold">{digest.subject}</p>
        <p className="mb-6 rounded-2xl bg-bg-primary px-4 py-3 leading-relaxed text-text-secondary">
          {digest.intro}
        </p>
        {digest.sections.length === 0 ? (
          <p className="text-text-secondary">Cuando haya acciones abiertas, aparecerán aquí agrupadas por cliente.</p>
        ) : (
          <div className="flex flex-col gap-5">
            {digest.sections.map((s) => (
              <section key={s.workload.cif} className="flex gap-4">
                <ClientAvatar name={s.workload.name} colorKey={s.workload.cif} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/clients?cif=${encodeURIComponent(s.workload.cif)}`} className="text-lg font-extrabold hover:text-brand">
                      {s.workload.name}
                    </Link>
                    <span className="text-sm font-bold text-text-secondary">{workloadLabel(s.workload)}</span>
                  </div>
                  <ul className="list-disc pl-5 text-[0.95rem] leading-relaxed text-text-secondary marker:text-brand">
                    {s.lines.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
