import { useState } from 'react'
import RankedView from './RankedView'
import ScoutView from './ScoutView'
import type { Achievement } from '../lib/types'

type ScoutSide = 'chat' | 'ranked'

// The Scout tab: a two-way switch on top. Chat is the Scout conversation and
// Ranked is the old Ranked tab, moved in here so the bar has room for the
// Helper. Both screens are the ones that already existed, unchanged.
//
// The chat stays mounted (just hidden) while Ranked is showing, so a half-typed
// message and the open conversation are still there when you switch back.
export default function ScoutTab({
  achievements,
  goal,
  onOpenSettings,
  onSaved,
}: {
  achievements: Achievement[]
  goal: string
  onOpenSettings: () => void
  onSaved: () => void
}) {
  const [side, setSide] = useState<ScoutSide>('chat')

  return (
    <div className="flex flex-col gap-3" data-testid="scout-tab">
      <div role="group" aria-label="Scout view" className="flex rounded-xl bg-ink/5 p-1">
        {(['chat', 'ranked'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={side === s}
            onClick={() => setSide(s)}
            className={`min-h-10 flex-1 rounded-lg text-sm font-semibold transition-colors ${
              side === s ? 'bg-surface text-ink shadow-card' : 'text-ink/55'
            }`}
          >
            {s === 'chat' ? 'Chat' : 'Ranked'}
          </button>
        ))}
      </div>
      <div hidden={side !== 'chat'}>
        <ScoutView achievements={achievements} goal={goal} onOpenSettings={onOpenSettings} onSaved={onSaved} />
      </div>
      {side === 'ranked' && <RankedView achievements={achievements} goal={goal} onOpenSettings={onOpenSettings} />}
    </div>
  )
}
