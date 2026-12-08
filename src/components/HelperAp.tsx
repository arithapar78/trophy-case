import { QuietButton } from './HelperFields'
import { useHelperData } from './useHelperData'
import { apSuggestions } from '../lib/apPlanning'
import { countCourses } from '../lib/helperCourses'

// AP planning (Phase 20, Feature 41.5): the APs that go with the majors you
// picked, from a plain list we wrote. We can't know what your school offers.
export default function HelperAp({ onClose }: { onClose: () => void }) {
  const { profile, courses } = useHelperData()
  if (!profile) return <p className="text-sm text-ink/60">Loading…</p>
  const counts = countCourses(courses)
  const suggestions = apSuggestions(profile.majors ?? [], courses)
  return (
    <div className="flex flex-col gap-4" data-testid="helper-ap">
      <QuietButton onClick={onClose} testId="ap-back">Back</QuietButton>
      <h3 className="text-base font-semibold">AP planning</h3>
      <p className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10" data-testid="ap-counts">
        You have {counts.apTaken} AP course{counts.apTaken === 1 ? '' : 's'} taken and {counts.apPlanned} planned. Add or change them under Courses and AP scores.
      </p>
      {suggestions.map((s) => (
        <section key={s.major || 'general'} data-testid="ap-group">
          <h4 className="text-sm font-semibold">{s.major ? `For ${s.major}` : 'Common choices'}</h4>
          <ul className="mt-2 flex flex-col gap-2">
            {s.aps.map((a) => (
              <li key={a.name} className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 text-sm ring-1 ring-ink/15">
                <span>{a.name}</span>
                {a.onYourList && <span className="text-xs font-semibold text-accent-ink">On your list</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-ink/60">This is a general list. Your school may not offer every course, so ask your counselor, and pick what you can handle.</p>
    </div>
  )
}
