import type { Tier } from '../lib/chances'
import type { RatedCollege } from '../lib/collegeList'
import type { FileSource } from '../lib/colleges'

const TIER_LABEL: Record<Tier, string> = { reach: 'Reach', target: 'Target', safety: 'Safety' }
const SOURCE_LABEL = { scorecard: 'College Scorecard (US Dept. of Education)', commonDataSet: "the school's Common Data Set", you: 'what you entered' } as const

// One US school: the range, then exactly what it was worked out from and
// where each number came from. Never a single precise percentage.
export default function CollegeCard({ rated, source, saved, onToggleSave }: { rated: RatedCollege; source: FileSource; saved: boolean; onToggleSave: () => void }) {
  const { college: c, estimate: e } = rated
  return (
    <li className="rounded-2xl bg-surface p-4 ring-1 ring-ink/15" data-testid="college-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{c.name}</p>
          <p className="text-sm text-ink/60">
            {c.city}, {c.state}
          </p>
        </div>
        {e.kind === 'estimate' && e.tier && (
          <span className="shrink-0 rounded-full bg-ink/[0.06] px-3 py-1 text-sm font-semibold" data-testid="college-tier">
            {TIER_LABEL[e.tier]}
          </span>
        )}
      </div>

      {e.kind === 'estimate' ? (
        <>
          <p className="mt-2 text-lg font-semibold" data-testid="college-range">
            {e.label}
          </p>
          <p className="text-xs text-ink/60">An estimate of your chance, not a prediction.</p>
          <p className="mt-3 text-sm font-medium">What this used</p>
          <ul className="text-sm text-ink/80" data-testid="college-used">
            {e.used.map((u) => (
              <li key={u.key}>
                • {u.text} <span className="text-ink/60">(from {SOURCE_LABEL[u.source]}{u.source === 'scorecard' ? `, released ${source.released}` : ''})</span>
              </li>
            ))}
          </ul>
          {(e.notUsed.length > 0 || e.notes.length > 0) && (
            <ul className="mt-1 text-sm text-ink/70" data-testid="college-not-used">
              {[...e.notUsed, ...e.notes].map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-ink/70" data-testid="college-none">{e.reason}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onToggleSave} data-testid="college-save" className="min-h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-accent/40 text-accent-ink active:bg-accent/10">
          {saved ? 'Remove from my list' : 'Add to my list'}
        </button>
        {c.url && (
          <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-accent-ink underline">
            Their website
          </a>
        )}
        {c.netPriceCalculatorUrl && (
          <a href={c.netPriceCalculatorUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-accent-ink underline">
            Price calculator
          </a>
        )}
      </div>
    </li>
  )
}
