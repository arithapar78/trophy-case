import { useCallback, useEffect, useState } from 'react'
import { useAccount } from '../lib/account'
import { AiSignInRequiredError, AiUnavailableError } from '../lib/aiClient'
import { formatDate, todayISO } from '../lib/dates'
import {
  categoryBars,
  changesSince,
  describeChanges,
  getSavedSummary,
  groupByCategory,
  hasChanges,
  profileTotals,
  writeSummaryWithAi,
  yearSpan,
  type SavedSummary,
} from '../lib/profile'
import { drawProfileCard, profileCardFileName } from '../lib/profileCard'
import { makeProfileExport, profileExportFileName } from '../lib/profileExport'
import { shareOrDownload } from '../lib/share'
import type { AchievementWithPhotos } from '../lib/types'
import { getName } from '../lib/welcome'
import CreditsNote from './CreditsNote'
import HeadshotPicker from './HeadshotPicker'
import ResumeDetailsForm from './ResumeDetailsForm'
import { getHeadshot } from '../lib/headshot'
import { getRankings } from '../lib/goal'
import { hasContactDetails, planResume, resumeFileName } from '../lib/resume'
import { makeResumePdf } from '../lib/resumeExport'
import { getResumeDetails } from '../lib/resumeDetails'
import { changedSincePolish, savedFromDraft, type PolishDraft, type SavedPolish } from '../lib/resumePolish'
import { polishWithAi } from '../lib/resumePolishClient'
import { clearPolish, getSavedPolish, savePolish } from '../lib/resumePolishStore'
import ResumePolishReview from './ResumePolishReview'
import type { Ranking } from '../lib/types'
import type { ResumeDetails } from '../lib/validation'

interface Props {
  rows: AchievementWithPhotos[]
  categories: string[]
  goal: string
  onOpenSettings: () => void
  onOpen: (row: AchievementWithPhotos) => void
}

// The fourth tab: who you are, on one page. The profile card at the top
// (summary, strengths, totals, a chart of categories), then every
// achievement grouped by category. The summary is written only on a tap.
export default function MeView({ rows, categories, goal, onOpenSettings, onOpen }: Props) {
  const { user } = useAccount()
  const [saved, setSaved] = useState<SavedSummary>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [imageNote, setImageNote] = useState<string>()
  const [displayName, setDisplayName] = useState('')
  const [hasHeadshot, setHasHeadshot] = useState(false)
  const [includePhoto, setIncludePhoto] = useState(false) // off every time: many US résumés leave photos out
  const [goalFirst, setGoalFirst] = useState(true)
  const [includeEarly, setIncludeEarly] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [askContact, setAskContact] = useState(false)
  const [savedPolish, setSavedPolish] = useState<SavedPolish>()
  const [draft, setDraft] = useState<PolishDraft>()
  const [polishing, setPolishing] = useState(false)
  const [details, setDetails] = useState<ResumeDetails>()
  const [rankings, setRankings] = useState<Map<string, Ranking>>(new Map())

  const achievements = rows.map((r) => r.achievement)
  const totals = profileTotals(achievements)
  const bars = categoryBars(achievements)
  const groups = groupByCategory(rows, categories)
  const changes = saved ? changesSince(saved, achievements, goal) : undefined
  const byId = new Map(achievements.map((a) => [a.id, a]))

  const load = useCallback(async () => setSaved(await getSavedSummary()), [])
  useEffect(() => {
    void load()
    void getName().then(setDisplayName)
    void getHeadshot().then((blob) => setHasHeadshot(blob !== undefined))
    void getResumeDetails().then(setDetails)
    void getRankings().then(setRankings)
    void getSavedPolish().then(setSavedPolish)
  }, [load])

  async function write() {
    setBusy(true)
    setError(undefined)
    try {
      setSaved(await writeSummaryWithAi(goal, achievements))
    } catch (err) {
      if (err instanceof AiSignInRequiredError) setError('Sign in to use AI. Open Settings to sign in.')
      else setError(err instanceof AiUnavailableError ? err.message : "The AI didn't work this time. Try again in a minute.")
    } finally {
      setBusy(false)
    }
  }

  // Phase 13: the whole profile as one file, photos at the bottom as proof.
  async function exportProfile() {
    setImageNote(undefined)
    try {
      const blob = await makeProfileExport({ name: await getName(), goal, summary: saved, rows, categories, now: new Date() })
      const how = await shareOrDownload(blob, profileExportFileName())
      setImageNote(how === 'downloaded' ? 'Profile saved to your downloads.' : undefined)
    } catch {
      setImageNote("Couldn't make the profile file on this device.")
    }
  }

  // What goes on the résumé. The same plan drives the note under the button
  // and the file itself, so the note is never out of step with the file.
  const resumeInput = {
    achievements,
    rankings,
    goal,
    goalFirst,
    details,
    fallbackName: displayName,
    // The résumé's own summary comes from Polish with AI (never the coaching summary above).
    summary: savedPolish?.summary || undefined,
    polish: savedPolish,
    includeBeforeHighSchool: includeEarly,
    showPhoto: includePhoto && hasHeadshot,
    categoryOrder: categories,
  }
  const resumePlan = achievements.length > 0 ? planResume(resumeInput) : undefined
  const canRankByGoal = goal.trim() !== '' && rankings.size > 0

  async function refreshHeadshot() {
    const photo = await getHeadshot()
    setHasHeadshot(photo !== undefined)
    if (!photo) setIncludePhoto(false)
  }

  // Tapping Export with no name or contact details asks first, every time.
  function exportClicked() {
    if (!hasContactDetails(details, displayName)) setAskContact(true)
    else void exportResume()
  }

  // One Polish run: the only place that costs credits. Everything after it
  // (the review, undoing lines, exporting again) happens on the phone.
  async function polish() {
    setPolishing(true)
    setError(undefined)
    try {
      setDraft(await polishWithAi(achievements, details?.fullName || displayName, goal, categories))
    } catch (err) {
      if (err instanceof AiSignInRequiredError) setError('Sign in to use AI. Open Settings to sign in.')
      else setError(err instanceof AiUnavailableError ? err.message : "The AI didn't work this time. Try again in a minute.")
    } finally {
      setPolishing(false)
    }
  }

  async function confirmPolish() {
    if (!draft) return
    const accepted = savedFromDraft(draft, Date.now())
    await savePolish(accepted)
    setSavedPolish(accepted)
    setDraft(undefined)
    await exportResume(accepted)
  }

  async function usePlainWording() {
    await clearPolish()
    setSavedPolish(undefined)
  }

  async function exportResume(polishOverride?: SavedPolish) {
    setAskContact(false)
    setImageNote(undefined)
    const input = polishOverride ? { ...resumeInput, polish: polishOverride, summary: polishOverride.summary || undefined } : resumeInput
    try {
      const blob = await makeResumePdf(input, input.showPhoto ? await getHeadshot() : undefined)
      const how = await shareOrDownload(blob, resumeFileName())
      setImageNote(how === 'downloaded' ? 'Résumé saved to your downloads.' : undefined)
    } catch {
      setImageNote("Couldn't make the résumé on this device.")
    }
  }

  async function saveImage() {
    setImageNote(undefined)
    try {
      const photo = await getHeadshot()
      const headshot = photo ? await createImageBitmap(photo) : undefined
      const blob = await drawProfileCard({ summary: saved, totals, bars, headshot })
      headshot?.close()
      const how = await shareOrDownload(blob, profileCardFileName())
      setImageNote(how === 'downloaded' ? 'Picture saved to your downloads.' : undefined)
    } catch {
      setImageNote("Couldn't make the picture on this device.")
    }
  }

  if (achievements.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <div className="mt-6 text-center text-ink/70" data-testid="me-empty">
          <p className="text-lg font-semibold text-ink">Nothing here yet</p>
          <p className="mt-1 text-sm">Save a few achievements and this page becomes your profile: everything you've done, on one page.</p>
        </div>
        {/* Your photo and résumé details can be set up before the first achievement. */}
        <section className="rounded-[var(--radius-sheet)] bg-surface p-5 shadow-card ring-1 ring-ink/5">
          <HeadshotPicker name={displayName} onChange={() => void refreshHeadshot()} />
          <ResumeDetailsForm onSaved={setDetails} open={detailsOpen} onOpenChange={setDetailsOpen} />
          <button
            type="button"
            data-testid="export-resume"
            disabled
            className="mt-4 min-h-11 w-full rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-accent/50 disabled:opacity-40"
          >
            Export résumé
          </button>
          <p className="mt-2 text-center text-xs text-ink/60" data-testid="resume-empty-note">
            Add an achievement first.
          </p>
        </section>
      </div>
    )
  }

  const aiButton = 'min-h-11 flex-1 rounded-2xl px-4 text-sm font-semibold transition-colors disabled:opacity-40'

  return (
    <div className="flex flex-col gap-5">
      {/* The profile card. The picture made by "Save as image" is drawn from
          the same numbers in src/lib/profileCard.ts. */}
      <section className="overflow-hidden rounded-[var(--radius-sheet)] bg-surface shadow-card ring-1 ring-ink/5" data-testid="profile-card">
        <div className="bg-accent px-5 pb-12 pt-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest opacity-90">Trophy Case</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Who you are</h2>
        </div>

        <dl className="-mt-8 mx-4 grid grid-cols-3 rounded-2xl bg-surface py-3 text-center shadow-card ring-1 ring-ink/5" data-testid="profile-totals">
          <div>
            <dt className="sr-only">Achievements</dt>
            <dd className="text-2xl font-extrabold">{totals.achievements}</dd>
            <dd className="text-xs text-ink/55">{totals.achievements === 1 ? 'achievement' : 'achievements'}</dd>
          </div>
          <div>
            <dt className="sr-only">Categories</dt>
            <dd className="text-2xl font-extrabold">{totals.categories}</dd>
            <dd className="text-xs text-ink/55">{totals.categories === 1 ? 'category' : 'categories'}</dd>
          </div>
          <div>
            <dt className="sr-only">Years</dt>
            <dd className={`${totals.firstYear === totals.lastYear ? 'text-2xl' : 'text-lg leading-8'} font-extrabold`}>
              {yearSpan(totals).replace(' to ', '–')}
            </dd>
            <dd className="text-xs text-ink/55">{totals.firstYear === totals.lastYear ? 'year' : 'years'}</dd>
          </div>
        </dl>

        <div className="px-5 pb-5 pt-4">
          <div className="mb-4">
            <HeadshotPicker name={displayName} onChange={() => void refreshHeadshot()} />
          </div>
          {saved ? (
            <div data-testid="profile-summary">
              <p className="leading-relaxed">{saved.text}</p>
              {saved.strengths.length > 0 && (
                <ul className="mt-4 flex flex-col gap-3" data-testid="profile-strengths">
                  {saved.strengths.map((s) => (
                    <li key={s.name} className="flex gap-3">
                      <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
                      <div>
                        <p className="font-semibold leading-tight">{s.name}</p>
                        {s.why && <p className="text-sm text-ink/65">{s.why}</p>}
                        {s.achievementIds.some((id) => byId.has(id)) && (
                          <p className="mt-0.5 text-xs text-ink/50">
                            Shown by:{' '}
                            {s.achievementIds
                              .map((id) => byId.get(id)?.title)
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-xs text-ink/50" data-testid="summary-written">
                Written {formatDate(todayISO(new Date(saved.writtenAt)))} from {saved.achievementIds.length}{' '}
                achievement{saved.achievementIds.length === 1 ? '' : 's'}.
                {changes && hasChanges(changes) && (
                  <span className="font-medium text-accent-ink" data-testid="summary-stale">
                    {' '}
                    {describeChanges(changes)}
                  </span>
                )}
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink/65">
              A short, honest read on who you are, written by AI from your achievements{goal ? ' and your goal' : ''}. Only the words
              are sent, never photos.
            </p>
          )}

          {saved?.mock && (
            <p className="mt-3 rounded-2xl bg-accent/15 p-3 text-sm" role="status">
              <strong>MOCK summary.</strong> The AI function has no key yet, so this is a sample.
            </p>
          )}

          {/* A small chart: how many achievements in each category. */}
          <div className="mt-5 flex flex-col gap-2" data-testid="category-chart">
            {bars.map((bar) => (
              <div key={bar.category} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 truncate">{bar.category}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-accent/15">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(8, bar.fraction * 100)}%` }} />
                </span>
                <span className="w-6 text-right font-semibold text-accent-ink">{bar.count}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex gap-2">
            {user === null ? (
              <button
                type="button"
                data-testid="me-signin"
                onClick={onOpenSettings}
                className={`${aiButton} text-accent-ink ring-1 ring-accent/50 active:bg-accent/15`}
              >
                Sign in to use AI
              </button>
            ) : (
              <button
                type="button"
                data-testid="write-summary"
                disabled={busy}
                onClick={() => void write()}
                className={`${aiButton} bg-accent text-white shadow-card active:scale-[0.98]`}
              >
                {busy ? 'Writing…' : saved ? 'Refresh' : 'Write my summary'}
              </button>
            )}
            <button
              type="button"
              data-testid="save-image"
              onClick={() => void saveImage()}
              className={`${aiButton} text-ink ring-1 ring-ink/15 active:bg-ink/5`}
            >
              Save as image
            </button>
          </div>
          <button
            type="button"
            data-testid="export-profile"
            onClick={() => void exportProfile()}
            className="mt-2 min-h-11 w-full rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-accent/50 active:bg-accent/15"
          >
            Export my profile (with proof)
          </button>
          <div className="mt-2 rounded-2xl p-3 ring-1 ring-ink/10" data-testid="resume-box">
            {hasHeadshot && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5" data-testid="resume-include-photo" checked={includePhoto} onChange={(e) => setIncludePhoto(e.target.checked)} />
                Include photo
              </label>
            )}
            {canRankByGoal && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5" data-testid="resume-goal-first" checked={goalFirst} onChange={(e) => setGoalFirst(e.target.checked)} />
                Best matches for my goal first
              </label>
            )}
            {resumePlan && resumePlan.beforeHighSchool > 0 && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5" data-testid="resume-include-early" checked={includeEarly} onChange={(e) => setIncludeEarly(e.target.checked)} />
                <span>
                  Include before high school
                  <span className="block text-xs text-ink/60" data-testid="resume-early-count">
                    {resumePlan.beforeHighSchool} earlier item{resumePlan.beforeHighSchool === 1 ? '' : 's'}
                    {includeEarly ? ' included' : ' left out'}
                  </span>
                </span>
              </label>
            )}
            {resumePlan && resumePlan.omitted > 0 && (
              <p className="mb-2 rounded-xl bg-accent/15 p-3 text-sm" role="status" data-testid="resume-omitted">
                {resumePlan.omitted} achievement{resumePlan.omitted === 1 ? '' : 's'} didn't fit on 2 pages. The strongest are kept.
              </p>
            )}
            {user === null ? (
              <button type="button" data-testid="resume-polish-signin" onClick={onOpenSettings} className="mb-2 min-h-11 w-full rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-ink/15 active:bg-ink/5">
                Sign in to polish with AI
              </button>
            ) : (
              <button
                type="button"
                data-testid="resume-polish"
                disabled={polishing}
                onClick={() => void polish()}
                className="mb-2 min-h-11 w-full rounded-2xl bg-accent px-4 text-sm font-semibold text-white shadow-card disabled:opacity-40 active:scale-[0.98]"
              >
                {polishing ? 'Polishing…' : savedPolish ? 'Polish again with AI' : 'Polish with AI'}
              </button>
            )}
            {savedPolish && (
              <p className="mb-2 text-xs text-ink/60" data-testid="polish-status">
                Polished {formatDate(todayISO(new Date(savedPolish.writtenAt)))}.
                {changedSincePolish(achievements, savedPolish) > 0 && (
                  <span data-testid="polish-changed">
                    {' '}
                    {changedSincePolish(achievements, savedPolish)} changed since polish, so the original wording is used for them until you polish again.
                  </span>
                )}{' '}
                <button type="button" data-testid="resume-polish-clear" onClick={() => void usePlainWording()} className="font-semibold text-accent-ink underline">
                  Go back to original wording
                </button>
              </p>
            )}
            {askContact && (
              <div className="mb-2 rounded-xl bg-accent/15 p-3 text-sm" role="alertdialog" aria-label="No contact details" data-testid="resume-contact-prompt">
                <p>Your résumé has no name or contact details yet.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    data-testid="resume-fill-details"
                    onClick={() => {
                      setAskContact(false)
                      setDetailsOpen(true)
                    }}
                    className="min-h-11 flex-1 rounded-2xl bg-accent px-3 font-semibold text-white"
                  >
                    Fill in details
                  </button>
                  <button type="button" data-testid="resume-export-anyway" onClick={() => void exportResume()} className="min-h-11 flex-1 rounded-2xl px-3 font-semibold ring-1 ring-ink/15">
                    Export anyway
                  </button>
                </div>
              </div>
            )}
            <button
              type="button"
              data-testid="export-resume"
              onClick={exportClicked}
              className="min-h-11 w-full rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-accent/50 active:bg-accent/15"
            >
              Export résumé
            </button>
          </div>
          {error && (
            <p className="mt-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          {imageNote && <p className="mt-2 text-sm text-ink/60">{imageNote}</p>}
          <CreditsNote />
          <ResumeDetailsForm onSaved={setDetails} open={detailsOpen} onOpenChange={setDetailsOpen} />
        </div>
      </section>

      {draft && (
        <ResumePolishReview draft={draft} achievements={achievements} onChange={setDraft} onConfirm={() => void confirmPolish()} onCancel={() => setDraft(undefined)} />
      )}

      {/* Everything, on one page. */}
      <section data-testid="me-list">
        <h2 className="font-semibold">Everything you've done</h2>
        {groups.map((group) => (
          <div key={group.category} className="mt-4" data-testid="me-group">
            <h3 className="flex items-baseline justify-between text-xs font-semibold uppercase tracking-wide text-ink/50">
              <span>{group.category}</span>
              <span>{group.items.length}</span>
            </h3>
            <ul className="mt-2 overflow-hidden rounded-2xl bg-surface shadow-card ring-1 ring-ink/5">
              {group.items.map((row) => {
                const a = row.achievement
                const detail = a.result || a.role
                return (
                  <li key={a.id} className="border-b border-ink/5 last:border-0">
                    <button type="button" onClick={() => onOpen(row)} className="flex w-full items-baseline gap-3 px-4 py-3 text-left active:bg-ink/5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{a.title}</span>
                        {detail && <span className="block truncate text-sm text-ink/60">{detail}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-ink/50">{formatDate(a.date)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
