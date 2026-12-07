import { useEffect, useState } from 'react'
import { QuietButton, inputClass } from './HelperFields'
import { formatDate } from '../lib/dates'
import { IMPACT_LABELS, TIER_LABELS, setActivityTag, watchActivities, type HelperActivity } from '../lib/helperActivities'
import { ACTIVITY_IMPACTS, ACTIVITY_TIERS } from '../lib/helperTypes'

// The achievements already saved, ready to tag. Nothing is typed again.
export default function HelperActivities({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<HelperActivity[] | undefined>(undefined)

  useEffect(() => watchActivities(setItems), [])

  return (
    <section className="flex flex-col gap-4" data-testid="helper-activities" aria-labelledby="helper-activities-title">
      <div>
        <h2 id="helper-activities-title" className="text-xl font-semibold">Your activities</h2>
        <p className="mt-1 text-sm text-ink/70">
          These are the achievements you already saved. Tell the Helper how big each one was. This never changes the achievement itself.
        </p>
      </div>

      {items === undefined ? (
        <p className="text-sm text-ink/60">Loading…</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl bg-ink/[0.03] p-4 text-sm text-ink/70 ring-1 ring-ink/10" data-testid="helper-activities-empty">
          Nothing saved yet. Add an achievement on the Achievements tab and it will show up here.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.achievement.id} className="flex flex-col gap-2 rounded-2xl bg-surface p-3 ring-1 ring-ink/15" data-testid="helper-activity">
              <div>
                <p className="font-medium">{item.achievement.title}</p>
                <p className="text-xs text-ink/60">
                  {formatDate(item.achievement.date)}
                  {item.tagged ? '' : ' · counts as "took part" until you pick'}
                </p>
              </div>
              <label className="flex flex-col gap-1 text-xs font-medium text-ink/70">
                How big was it?
                <select
                  className={inputClass}
                  value={item.tier}
                  data-testid="helper-activity-tier"
                  onChange={(e) => void setActivityTag(item.achievement.id, { tier: Number(e.target.value) })}
                >
                  {ACTIVITY_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {TIER_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-ink/70">
                What kind?
                <select
                  className={inputClass}
                  value={item.impact}
                  data-testid="helper-activity-impact"
                  onChange={(e) => void setActivityTag(item.achievement.id, { impact: e.target.value })}
                >
                  {ACTIVITY_IMPACTS.map((i) => (
                    <option key={i} value={i}>
                      {IMPACT_LABELS[i]}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}

      <QuietButton onClick={onClose} testId="helper-activities-done">Done</QuietButton>
    </section>
  )
}
