import type { Priority } from '@/lib/mock-data'
import { Badge, type Tone } from '@/components/ui'

// alta = accent (urgency), media = warning, baja = neutral, informativa = info. Always text, never colour alone.
const TONE: Record<Priority, Tone> = {
  alta: 'accent',
  media: 'warning',
  baja: 'neutral',
  informativa: 'info',
}

const LABEL: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
  informativa: 'Informativa',
}

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <Badge tone={TONE[priority]}>
      <span className="sr-only">Prioridad </span>
      {LABEL[priority]}
    </Badge>
  )
}
