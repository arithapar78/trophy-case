import { useState } from 'react'
import { QuietButton } from './HelperFields'
import { useHelperData } from './useHelperData'
import { countActivities } from '../lib/helperActivities'
import { countCourses } from '../lib/helperCourses'
import { gradeFromGradYear, gradeLabel } from '../lib/helperProfile'
import { TIMELINE, isTimelineGrade } from '../lib/helperTimeline'
import { improveNext } from '../lib/helperTips'

// "What to do next" (Phase 20, Features 41.1 and 41.2): three moves worked out
// by code from the gaps in the profile, and what to do in each grade.
export default function HelperNext({ onClose }: { onClose: () => void }) {
  const { profile, courses, activities, saved } = useHelperData()
  const [picked, setPicked] = useState<9 | 10 | 11 | 12 | undefined>(undefined)
  if (!profile) return <p className="text-sm text-ink/60">Loading…</p>

  const now = new Date()
  const own = gradeFromGradYear(profile.gradYear, now)
  const grade = picked ?? (own !== undefined && isTimelineGrade(own) ? own : 11)
  const tips = improveNext({ profile, courses: countCourses(courses), activities: countActivities(activities), savedColleges: saved.length, grade: own, now })

  return (
    <div className="flex flex-col gap-4" data-testid="helper-next">
      <QuietButton onClick={onClose} testId="next-back">Back</QuietButton>
      <section>
        <h3 className="text-base font-semibold">What to improve next</h3>
        {tips.length === 0 ? (
          <p className="mt-1 text-sm text-ink/70" data-testid="tips-none">Nothing stands out right now. Keep going.</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-3" data-testid="tips">
            {tips.map((t, i) => (
              <li key={t.id} className="rounded-2xl bg-surface p-4 ring-1 ring-ink/15" data-testid="tip">
                <p className="font-semibold">{i + 1}. {t.title}</p>
                <p className="mt-1 text-sm text-ink/80">{t.why}</p>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-2 text-xs text-ink/60">These come from what you entered, not from an AI.</p>
      </section>

      <section data-testid="timeline">
        <h3 className="text-base font-semibold">Year by year</h3>
        <p className="text-sm text-ink/70">{own !== undefined ? `You're in ${gradeLabel(own)}.` : 'Add your graduation year to see your grade.'} Plain advice, no school deadlines: check each school's own page for those.</p>
        <div className="mt-2 flex gap-2" role="group" aria-label="Grade">
          {([9, 10, 11, 12] as const).map((g) => (
            <button key={g} type="button" aria-pressed={g === grade} onClick={() => setPicked(g)} data-testid={`timeline-grade-${g}`} className={`min-h-11 flex-1 rounded-xl text-sm font-semibold ring-1 ${g === grade ? 'bg-accent text-white ring-accent' : 'bg-surface ring-ink/15 active:bg-ink/5'}`}>
              {g}th
            </button>
          ))}
        </div>
        <ul className="mt-3 flex flex-col gap-2" data-testid="timeline-items">
          {TIMELINE[grade].map((item) => (
            <li key={item.text} className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10">
              <span className="font-semibold">{item.when}: </span>
              {item.text}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
