import { useEffect, useMemo, useState } from 'react'
import CollegeCard from './CollegeCard'
import { QuietButton } from './HelperFields'
import { useHelperData } from './useHelperData'
import { hasStudentNumbers, studentNumbers, ukFit, type OfferFit, type Tier } from '../lib/chances'
import { AiSignInRequiredError, AiUnavailableError } from '../lib/aiClient'
import type { HelperExplainResponse } from '../lib/aiTypes'
import { BROWSE_LIMIT, gpaById, isOlderThan, rate, searchColleges, suggestList, wantedCountries, worldLinksFor, type BrowseFilters } from '../lib/collegeList'
import { buildExplainRequest, computedExplanation, explainListWithAi, rangesOf } from '../lib/helperExplain'
import { loadColleges, type CollegeData, type UkRecord } from '../lib/colleges'
import { countActivities } from '../lib/helperActivities'
import { saveCollege, unsaveCollege } from '../lib/helperSaved'

const TIER_HELP: Record<Tier, string> = {
  reach: 'Reach: a long shot, even for strong students.',
  target: 'Target: your numbers are in line with theirs.',
  safety: 'Safety: your numbers are comfortably above theirs.',
}
const FIT_TEXT: Record<OfferFit, string> = {
  meets: 'Your predicted grades meet their usual offer.',
  close: 'Your predicted grades are close to their usual offer.',
  below: 'Your predicted grades are below their usual offer.',
}

function UkCard({ record, fit }: { record: UkRecord; fit: OfferFit | undefined }) {
  return (
    <li className="rounded-2xl bg-surface p-4 ring-1 ring-ink/15" data-testid="uk-card">
      <p className="font-semibold">{record.name}</p>
      <p className="text-sm text-ink/60">{record.country}</p>
      {record.policyOnly ? (
        <p className="mt-2 text-sm text-ink/80">Policy only: they don't publish one set of grades here. Check their page.</p>
      ) : (
        <p className="mt-2 text-sm text-ink/80">
          Usual entry requirement: A-levels {record.aLevelLow === record.aLevelHigh ? record.aLevelLow : `${record.aLevelLow} to ${record.aLevelHigh}`}
          {record.ibLow !== undefined && `, IB ${record.ibLow === record.ibHigh || record.ibHigh === undefined ? record.ibLow : `${record.ibLow} to ${record.ibHigh}`} points`}
          {record.variesByCourse && ' (varies by course)'}
        </p>
      )}
      {fit && <p className="mt-1 text-sm font-medium" data-testid="uk-fit">{FIT_TEXT[fit]}</p>}
      {record.note && <p className="mt-1 text-sm text-ink/70">{record.note}</p>}
      <p className="mt-1 text-xs text-ink/60">Read on their site on {record.source.checkedOn}. UK schools get a comparison, never a percentage.</p>
      <a href={record.source.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center text-sm text-accent-ink underline">
        Their page
      </a>
    </li>
  )
}

// "My college list" (Phase 20, Feature 40): a suggested list by tier, a
// search box, and the schools you saved. Everything is worked out on the phone.
export default function HelperColleges({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<CollegeData | undefined>(undefined)
  const [loadFailed, setLoadFailed] = useState(false)
  const { profile, courses, activities, saved } = useHelperData()
  const [filters, setFilters] = useState<BrowseFilters>({ query: '', state: '', size: '', control: '' })
  const [explain, setExplain] = useState<{ overview: string; byNumber: Map<number, string>; mock: boolean } | undefined>(undefined)
  const [explainBusy, setExplainBusy] = useState(false)
  const [explainNote, setExplainNote] = useState<string | undefined>(undefined)

  useEffect(() => {
    loadColleges().then(setData, () => setLoadFailed(true))
  }, [])

  const student = useMemo(() => (profile ? studentNumbers(profile, courses, countActivities(activities)) : undefined), [profile, courses, activities])
  const gpa = useMemo(() => (data ? gpaById(data) : undefined), [data])
  const suggested = useMemo(() => (data && profile && student ? suggestList(data, student, profile) : undefined), [data, profile, student])
  const results = useMemo(() => (data ? searchColleges(data.us, filters) : []), [data, filters])
  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved])

  const back = (
    <QuietButton onClick={onClose} testId="colleges-back">
      Back
    </QuietButton>
  )
  if (loadFailed) return <div className="flex flex-col gap-3"><p className="text-sm">The college list didn't load. Check your connection and try again.</p>{back}</div>
  if (!data || !profile || !student || !gpa || !suggested) return <p className="text-sm text-ink/60">Loading…</p>

  const hasNumbers = hasStudentNumbers(student)
  const countries = wantedCountries(profile)
  const wantsUs = countries.includes('United States')
  const wantsUk = countries.includes('United Kingdom')
  const world = worldLinksFor(data, countries)
  const toggle = (id: string) => (savedIds.has(id) ? unsaveCollege(id) : saveCollege(id))
  const card = (c: (typeof data.us)[number]) => (
    <CollegeCard key={c.id} rated={rate(student, c, gpa.get(c.id))} source={data.usSource} saved={savedIds.has(c.id)} onToggleSave={() => toggle(c.id)} />
  )
  const savedColleges = data.us.filter((c) => savedIds.has(c.id))
  const shown = [...suggested.reach, ...suggested.target, ...suggested.safety]
  const ranged = rangesOf(shown)
  const stale = isOlderThan(data.usSource.released, new Date(), 24)

  // One AI use, only when the student taps. The answer is checked on the
  // server; any school it did not explain acceptably gets our own sentence.
  async function runExplain() {
    setExplainBusy(true)
    setExplainNote(undefined)
    const byNumber = new Map<number, string>()
    ranged.forEach((r, i) => byNumber.set(i + 1, computedExplanation(r.estimate)))
    try {
      const request = buildExplainRequest(student!, profile!, countActivities(activities), shown)
      const answer: Extract<HelperExplainResponse, { ok: true }> = await explainListWithAi(request)
      for (const e of answer.explanations) byNumber.set(e.n, e.text)
      setExplain({ overview: answer.overview, byNumber, mock: answer.mock })
    } catch (err) {
      setExplain({ overview: '', byNumber, mock: false })
      setExplainNote(
        err instanceof AiSignInRequiredError
          ? 'Sign in (in Settings) and the AI can put this in its own words. Nothing was sent. Here is the plain version.'
          : err instanceof AiUnavailableError
            ? `${err.message} Here is the plain version.`
            : "The AI didn't work this time. Here is the plain version.",
      )
    } finally {
      setExplainBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4" data-testid="helper-colleges">
      {back}
      <h3 className="text-base font-semibold">My college list</h3>
      <p className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10" data-testid="estimate-note">
        This is an estimate, not a prediction. It uses each school's published numbers and a simple formula we wrote. Real decisions depend on much more.
      </p>

      {stale && (
        <p className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10" data-testid="stale-banner">
          The school numbers here are more than two years old. Check each school's own site before you rely on them.
        </p>
      )}

      {savedColleges.length > 0 && (
        <section data-testid="saved-list">
          <h4 className="text-sm font-semibold">Saved ({savedColleges.length})</h4>
          <ul className="mt-2 flex flex-col gap-3">{savedColleges.map(card)}</ul>
        </section>
      )}

      {wantsUs && (
        <section data-testid="suggested">
          <h4 className="text-sm font-semibold">Suggested for you</h4>
          {!hasNumbers ? (
            <p className="mt-1 text-sm text-ink/70" data-testid="needs-numbers">
              Add a SAT or ACT score or your GPA in Helper settings and we'll sort schools into Reach, Target and Safety. Without one we can't tell where you'd fit.
            </p>
          ) : (
            (['reach', 'target', 'safety'] as const).map((tier) => (
              <div key={tier} className="mt-3" data-testid={`tier-${tier}`}>
                <p className="text-sm font-medium">{TIER_HELP[tier]}</p>
                {suggested[tier].length === 0 ? (
                  <p className="text-sm text-ink/60">None match your preferences.</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-3">{suggested[tier].map((r) => card(r.college))}</ul>
                )}
              </div>
            ))
          )}
          {hasNumbers && ranged.length > 0 && (
            <div className="mt-4" data-testid="explain">
              <button type="button" onClick={runExplain} disabled={explainBusy} data-testid="explain-button" className="min-h-12 w-full rounded-2xl bg-surface px-4 font-semibold ring-1 ring-accent/40 text-accent-ink active:bg-accent/10 disabled:opacity-50">
                {explainBusy ? 'Working…' : 'Explain my list in plain words'}
              </button>
              <p className="mt-1 text-xs text-ink/60">Uses the AI (Anthropic). It sends your scores, GPA, course and activity counts, and the schools above. It does not send your name, school, email or achievements.</p>
              {explainNote && <p className="mt-2 text-sm" data-testid="explain-note">{explainNote}</p>}
              {explain && (
                <div className="mt-3 rounded-2xl bg-surface p-4 ring-1 ring-ink/15" data-testid="explain-result">
                  <p className="text-sm font-semibold">An estimate, not a prediction</p>
                  {explain.overview && <p className="mt-1 text-sm">{explain.overview}</p>}
                  <ul className="mt-2 flex flex-col gap-2 text-sm">
                    {ranged.map((r, i) => (
                      <li key={r.college.id} data-testid="explain-item">
                        <span className="font-medium">{r.college.name}</span> ({r.estimate.label}): {explain.byNumber.get(i + 1)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-ink/60">{explain.mock ? 'Sample text (no AI key on this server).' : 'Worded by the AI from the numbers above. It cannot change them.'}</p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {wantsUk && (
        <section data-testid="uk-section">
          <h4 className="text-sm font-semibold">United Kingdom</h4>
          <p className="text-sm text-ink/70">UK universities publish the grades they usually ask for, so you get a comparison instead of a chance.</p>
          <ul className="mt-2 flex flex-col gap-3">
            {data.uk.map((r) => (
              <UkCard key={r.id} record={r} fit={ukFit(profile, { ...r, variesByCourse: r.variesByCourse })} />
            ))}
          </ul>
        </section>
      )}

      {world.length > 0 && (
        <section data-testid="world-section">
          <h4 className="text-sm font-semibold">Other countries</h4>
          <p className="text-sm text-ink/70">We don't have numbers for these, only the school's own admissions page.</p>
          <ul className="mt-2 flex flex-col gap-2">
            {world.map((w) => (
              <li key={w.id} className="rounded-2xl bg-surface p-3 ring-1 ring-ink/15" data-testid="world-card">
                <p className="font-medium">{w.name} <span className="text-sm font-normal text-ink/60">({w.country})</span></p>
                <a href={w.admissionsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-accent-ink underline">Admissions page</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section data-testid="browser">
        <h4 className="text-sm font-semibold">Look up any US school</h4>
        <div className="mt-2 flex flex-col gap-2">
          <input
            type="search"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            placeholder="Search by name, city or state (like CA)"
            aria-label="Search schools"
            data-testid="college-search"
            className="min-h-11 w-full rounded-xl bg-surface px-3 text-base ring-1 ring-ink/15"
          />
          <div className="flex gap-2">
            <select aria-label="Size" value={filters.size} onChange={(e) => setFilters({ ...filters, size: e.target.value as BrowseFilters['size'] })} className="min-h-11 flex-1 rounded-xl bg-surface px-2 text-base ring-1 ring-ink/15">
              <option value="">Any size</option>
              <option value="small">Small (under 2,000)</option>
              <option value="medium">Medium</option>
              <option value="large">Large (over 10,000)</option>
            </select>
            <select aria-label="Type" value={filters.control} onChange={(e) => setFilters({ ...filters, control: e.target.value as BrowseFilters['control'] })} className="min-h-11 flex-1 rounded-xl bg-surface px-2 text-base ring-1 ring-ink/15">
              <option value="">Any type</option>
              <option value="public">Public</option>
              <option value="private-nonprofit">Private</option>
            </select>
          </div>
        </div>
        <ul className="mt-3 flex flex-col gap-3" data-testid="college-results">{results.map(card)}</ul>
        {results.length >= BROWSE_LIMIT && <p className="mt-2 text-sm text-ink/60">Showing the first {BROWSE_LIMIT}. Type more to narrow it down.</p>}
        {results.length === 0 && <p className="mt-2 text-sm text-ink/60">No school matches that.</p>}
      </section>

      <p className="text-xs text-ink/60" data-testid="data-note">
        US numbers are from the {data.usSource.name}, released {data.usSource.released}. Admission rates and scores change every year, so check the school's own site before you decide. Average GPAs come from each school's own Common Data Set, and only for the schools where we found one.
      </p>
      {back}
    </div>
  )
}
