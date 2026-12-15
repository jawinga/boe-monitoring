import Link from 'next/link'
import type { ClientMatch } from '@/lib/mock-data'
import { buildDigest, digestAsText, workloadLabel } from '@/lib/portal'
import CopyButton from './CopyButton'

/**
 * In-app preview of the morning email: grouped by client, one line per open
 * action. Built from the same data as the queue — the figures are real.
 */
export default function DigestPreview({ matches, reviewed }: { matches: ClientMatch[]; reviewed: number | null }) {
  const digest = buildDigest(matches, reviewed)

  return (
    <div className="border-[2px] border-border-heavy bg-bg-elevated shadow-[6px_6px_0_0_rgba(10,10,10,1)]">
      <div className="flex items-center justify-between border-b-2 border-border-heavy bg-bg-primary px-5 py-3">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary">
          Vista previa del resumen de la mañana
        </p>
        <CopyButton text={digestAsText(digest)} label="Copiar resumen" variant="outline" />
      </div>
      <div className="p-5">
        <p className="font-mono text-[11px] text-text-secondary">Asunto</p>
        <p className="mb-4 font-sans text-base font-bold">{digest.subject}</p>
        <p className="mb-5 border-l-[3px] border-text-primary pl-3 font-sans text-sm leading-relaxed text-text-secondary">
          {digest.intro}
        </p>
        {digest.sections.length === 0 ? (
          <p className="font-sans text-sm text-text-secondary">Cuando haya acciones abiertas, aparecerán aquí agrupadas por cliente.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border-light">
            {digest.sections.map((s) => (
              <section key={s.workload.cif} className="py-4 first:pt-0 last:pb-0">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/clients?cif=${encodeURIComponent(s.workload.cif)}`} className="font-serif text-xl font-bold">
                    {s.workload.name}
                  </Link>
                  <span className="font-mono text-[11px] font-bold text-text-secondary">{workloadLabel(s.workload)}</span>
                </div>
                <ul className="list-disc pl-5 font-sans text-sm leading-relaxed text-text-secondary">
                  {s.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
