import { useEffect, useRef, useState } from 'react'
import { useAccount } from '../lib/account'
import { AiSignInRequiredError, AiUnavailableError } from '../lib/aiClient'
import { formatDate, todayISO } from '../lib/dates'
import { getRankings } from '../lib/goal'
import { getHeadshot } from '../lib/headshot'
import { checklistProgress, profileChecklist, type ChecklistKey } from '../lib/profileChecklist'
import { hasContactDetails, planResume, resumeFileName } from '../lib/resume'
import { getResumeDetails, getResumeExportedAt, markResumeExported } from '../lib/resumeDetails'
import { makeResumePdf } from '../lib/resumeExport'
import { changedSincePolish, savedFromDraft, type PolishDraft, type SavedPolish } from '../lib/resumePolish'
import { polishWithAi } from '../lib/resumePolishClient'
import { clearPolish, getSavedPolish, savePolish } from '../lib/resumePolishStore'
import { shareOrDownload } from '../lib/share'
import type { Achievement, Ranking } from '../lib/types'
import type { ResumeDetails } from '../lib/validation'
import { getName } from '../lib/welcome'
import CreditsNote from './CreditsNote'
import HeadshotPicker from './HeadshotPicker'
import ResumeDetailsForm from './ResumeDetailsForm'
import ResumePolishReview from './ResumePolishReview'

interface Props {
  achievements: Achievement[]
  categories: string[]
  goal: string
  onOpenSettings: () => void
  onAddAchievement: () => void
  onEditAchievement: (id: string) => void
}

// The first thing on the Me tab: your photo, your name, and the big buttons
// to polish and export your résumé, with a checklist of what is still missing.
export default function ResumeCard({ achievements, categories, goal, onOpenSettings, onAddAchievement, onEditAchievement }: Props) {
  const { user } = useAccount()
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
  const [exportedAt, setExportedAt] = useState<number>()
  const [error, setError] = useState<string>()
  const [note, setNote] = useState<string>()
  const detailsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void getName().then(setDisplayName)
    void getHeadshot().then((blob) => setHasHeadshot(blob !== undefined))
    void getResumeDetails().then(setDetails)
    void getRankings().then(setRankings)
    void getSavedPolish().then(setSavedPolish)
    void getResumeExportedAt().then(setExportedAt)
  }, [])

  const empty = achievements.length === 0
  const name = details?.fullName || displayName

  // What goes on the résumé. The same plan drives the note under the button
  // and the file itself, so the note is never out of step with the file.
  const resumeInput = {
    achievements,
    rankings,
    goal,
    goalFirst,
    details,
    fallbackName: displayName,
    // The résumé's own summary comes from Polish with AI, never the Me tab's coaching summary.
    summary: savedPolish?.summary || undefined,
    polish: savedPolish,
    includeBeforeHighSchool: includeEarly,
    showPhoto: includePhoto && hasHeadshot,
    categoryOrder: categories,
  }
  const plan = empty ? undefined : planResume(resumeInput)
  const canRankByGoal = goal.trim() !== '' && rankings.size > 0
  const changed = savedPolish ? changedSincePolish(achievements, savedPolish) : 0

  const checklist = profileChecklist({ hasHeadshot, details, achievementCount: achievements.length, goal, exportedAt })
  const progress = checklistProgress(checklist)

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

  async function exportResume(polishOverride?: SavedPolish) {
    setAskContact(false)
    setNote(undefined)
    const input = polishOverride ? { ...resumeInput, polish: polishOverride, summary: polishOverride.summary || undefined } : resumeInput
    try {
      const blob = await makeResumePdf(input, input.showPhoto ? await getHeadshot() : undefined)
      const how = await shareOrDownload(blob, resumeFileName())
      await markResumeExported()
      setExportedAt(Date.now())
      setNote(how === 'downloaded' ? 'Résumé saved to your downloads.' : undefined)
    } catch {
      setNote("Couldn't make the résumé on this device.")
    }
  }

  // One Polish run: the only place that costs credits. Everything after it
  // (the review, undoing lines, exporting again) happens on the phone.
  async function polish() {
    setPolishing(true)
    setError(undefined)
    try {
      setDraft(await polishWithAi(achievements, name, goal, categories))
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

  function openDetails() {
    setDetailsOpen(true)
    requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  function checklistTap(key: ChecklistKey) {
    if (key === 'details') openDetails()
    else if (key === 'achievements') onAddAchievement()
    else if (key === 'goal') onOpenSettings()
    else if (key === 'export') exportClicked()
    // 'photo' is a label that opens the file picker itself (see below).
  }

  const row = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-sm active:bg-ink/5'

  return (
    <section className="rounded-[var(--radius-sheet)] bg-surface p-5 shadow-card ring-1 ring-ink/5" data-testid="resume-card">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent-ink">Your résumé</p>
      <h2 className="mt-1 text-2xl font-extrabold tracking-tight" data-testid="resume-card-name">
        {name || 'Add your name below'}
      </h2>
      <div className="mt-3">
        <HeadshotPicker name={name} onChange={() => void refreshHeadshot()} />
      </div>

      <div className="mt-4 flex flex-col gap-2" data-testid="resume-box">
        <button
          type="button"
          data-testid="export-resume"
          disabled={empty}
          onClick={exportClicked}
          className="min-h-14 w-full rounded-2xl bg-accent px-4 text-base font-bold text-white shadow-card disabled:opacity-40 active:scale-[0.98]"
        >
          Export résumé
        </button>
        {empty && (
          <p className="text-center text-xs text-ink/60" data-testid="resume-empty-note">
            Add an achievement first.
          </p>
        )}
        {!empty &&
          (user === null ? (
            <button type="button" data-testid="resume-polish-signin" onClick={onOpenSettings} className="min-h-12 w-full rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-ink/15 active:bg-ink/5">
              Sign in to polish with AI
            </button>
          ) : (
            <button
              type="button"
              data-testid="resume-polish"
              disabled={polishing}
              onClick={() => void polish()}
              className="min-h-12 w-full rounded-2xl px-4 text-base font-semibold text-accent-ink ring-1 ring-accent/50 disabled:opacity-40 active:bg-accent/15"
            >
              {polishing ? 'Polishing…' : savedPolish ? 'Polish again with AI' : 'Polish with AI'}
            </button>
          ))}

        {askContact && (
          <div className="rounded-xl bg-accent/15 p-3 text-sm" role="alertdialog" aria-label="No contact details" data-testid="resume-contact-prompt">
            <p>Your résumé has no name or contact details yet.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" data-testid="resume-fill-details" onClick={() => { setAskContact(false); openDetails() }} className="min-h-11 flex-1 rounded-2xl bg-accent px-3 font-semibold text-white">
                Fill in details
              </button>
              <button type="button" data-testid="resume-export-anyway" onClick={() => void exportResume()} className="min-h-11 flex-1 rounded-2xl px-3 font-semibold ring-1 ring-ink/15">
                Export anyway
              </button>
            </div>
          </div>
        )}

        {savedPolish && (
          <p className="text-xs text-ink/60" data-testid="polish-status">
            Polished {formatDate(todayISO(new Date(savedPolish.writtenAt)))}.
            {changed > 0 && (
              <span data-testid="polish-changed">
                {' '}
                {changed} changed since polish, so the original wording is used for them until you polish again.
              </span>
            )}{' '}
            <button type="button" data-testid="resume-polish-clear" onClick={() => void usePlainWording()} className="font-semibold text-accent-ink underline">
              Go back to original wording
            </button>
          </p>
        )}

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
        {plan && plan.beforeHighSchool > 0 && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5" data-testid="resume-include-early" checked={includeEarly} onChange={(e) => setIncludeEarly(e.target.checked)} />
            <span>
              Include before high school
              <span className="block text-xs text-ink/60" data-testid="resume-early-count">
                {plan.beforeHighSchool} earlier item{plan.beforeHighSchool === 1 ? '' : 's'}
                {includeEarly ? ' included' : ' left out'}
              </span>
            </span>
          </label>
        )}
        {plan && plan.omitted > 0 && (
          <p className="rounded-xl bg-accent/15 p-3 text-sm" role="status" data-testid="resume-omitted">
            {plan.omitted} achievement{plan.omitted === 1 ? '' : 's'} didn't fit on 2 pages. The strongest are kept.
          </p>
        )}
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {note && <p className="text-sm text-ink/60">{note}</p>}
        <CreditsNote />
      </div>

      {!progress.complete && (
        <div className="mt-4 rounded-2xl p-3 ring-1 ring-ink/10" data-testid="checklist">
          <p className="text-sm font-semibold">
            Profile checklist <span className="font-normal text-ink/60" data-testid="checklist-progress">{progress.done} of {progress.total} done</span>
          </p>
          <ul className="mt-1">
            {checklist.map((item) => (
              <li key={item.key}>
                {item.done ? (
                  <span className={`${row} text-ink/50`} data-testid={`check-${item.key}`} data-done="true">
                    <span aria-hidden="true">✓</span>
                    <span className="line-through">{item.label}</span>
                  </span>
                ) : item.key === 'photo' ? (
                  // A label opens the file picker with the tap itself, which phones require.
                  <label htmlFor="headshot-file" className={`${row} cursor-pointer`} data-testid="check-photo">
                    <span aria-hidden="true" className="text-accent-ink">○</span>
                    <span>{item.label}</span>
                  </label>
                ) : (
                  <button
                    type="button"
                    className={row}
                    data-testid={`check-${item.key}`}
                    disabled={item.key === 'export' && empty}
                    onClick={() => checklistTap(item.key)}
                  >
                    <span aria-hidden="true" className="text-accent-ink">○</span>
                    <span>{item.label}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div ref={detailsRef}>
        <ResumeDetailsForm onSaved={setDetails} open={detailsOpen} onOpenChange={setDetailsOpen} />
      </div>

      {draft && <ResumePolishReview draft={draft} achievements={achievements} onChange={setDraft} onConfirm={() => void confirmPolish()} onCancel={() => setDraft(undefined)} onEditAchievement={onEditAchievement} />}
    </section>
  )
}
