'use client'

import { Tabs } from '@/components/ui'

export type MatchesView = 'normativa' | 'ayudas'

/** id of the tabpanel the page renders under these tabs. */
export const MATCHES_PANEL_ID = 'matches-panel'

export default function MatchesViewTabs({
  view,
  onChange,
}: {
  view: MatchesView
  onChange: (view: MatchesView) => void
}) {
  return (
    <Tabs<MatchesView>
      className="mb-6"
      label="Tipo de expediente"
      value={view}
      onChange={onChange}
      items={[
        { value: 'normativa', label: 'Normativa', panelId: MATCHES_PANEL_ID },
        { value: 'ayudas', label: 'Ayudas', panelId: MATCHES_PANEL_ID },
      ]}
    />
  )
}
