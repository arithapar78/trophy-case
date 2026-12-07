import { useRef, useState } from 'react'
import CreditsNote from './CreditsNote'
import { PrimaryButton, QuietButton, inputClass } from './HelperFields'
import { AiSignInRequiredError, AiUnavailableError } from '../lib/aiClient'
import type { TranscriptCourseDraft } from '../lib/aiTypes'
import { useAccount } from '../lib/account'
import { saveCourse } from '../lib/helperCourses'
import { hasSeenTranscriptWarning, markTranscriptWarningSeen, readTranscriptWithAi, TRANSCRIPT_WARNING } from '../lib/helperTranscript'
import { COURSE_LEVELS, type CourseLevel } from '../lib/helperTypes'

interface Row {
  ticked: boolean
  name: string
  gradeYear: string // "" until picked
  level: string
}

const LEVEL_LABELS: Record<CourseLevel, string> = {
  regular: 'Regular', honors: 'Honors', ap: 'AP', 'ib-hl': 'IB HL', 'ib-sl': 'IB SL', 'dual-enrollment': 'Dual enrollment', 'a-level': 'A-level',
}

function toRow(c: TranscriptCourseDraft): Row {
  return { ticked: true, name: c.name, gradeYear: c.gradeYear === null ? '' : String(c.gradeYear), level: c.level }
}

// Reads a transcript with the AI into a confirmation card, like Scout's Save
// card: every course can be unticked or changed, and nothing is saved until
// the student taps Save.
export default function HelperTranscript({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { user } = useAccount()
  const fileInput = useRef<HTMLInputElement>(null)
  const [warning, setWarning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [mock, setMock] = useState(false)

  function start() {
    setMessage('')
    if (hasSeenTranscriptWarning()) fileInput.current?.click()
    else setWarning(true)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setMessage('')
    try {
      const result = await readTranscriptWithAi(file)
      setRows(result.courses.map(toRow))
      setMock(result.mock)
    } catch (e) {
      setMessage(e instanceof AiSignInRequiredError ? 'Sign in to use AI.' : e instanceof AiUnavailableError ? e.message : "The AI didn't work this time. Add your courses yourself.")
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function saveTicked() {
    if (!rows) return
    const chosen = rows.filter((r) => r.ticked)
    const missing = chosen.find((r) => !r.gradeYear)
    if (missing) {
      setMessage(`Pick the grade for ${missing.name || 'each course'} first.`)
      return
    }
    for (const r of chosen) {
      const result = await saveCourse({ name: r.name, gradeYear: r.gradeYear, level: r.level, planned: false })
      if (!result.ok) {
        setMessage(`"${r.name || 'A course'}": ${Object.values(result.errors)[0]}`)
        return
      }
    }
    setRows(null)
    setMessage('')
  }

  function change(index: number, changes: Partial<Row>) {
    setRows((rows ?? []).map((r, i) => (i === index ? { ...r, ...changes } : r)))
  }

  if (rows) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-accent/10 p-3 ring-1 ring-accent/25" data-testid="helper-transcript-card">
        <p className="text-sm font-medium" role="status">
          {mock ? <><strong>MOCK courses.</strong> The AI function has no key yet, so these are samples. </> : 'Here is what the AI found. '}
          Untick anything wrong, fix the rest, then save. Nothing is saved until you tap Save.
        </p>
        <ul className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-xl bg-surface p-3 ring-1 ring-ink/15" data-testid="helper-transcript-row">
              <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
                <input type="checkbox" checked={r.ticked} onChange={(e) => change(i, { ticked: e.target.checked })} className="h-6 w-6" aria-label={`Include ${r.name}`} />
                <input value={r.name} onChange={(e) => change(i, { name: e.target.value })} className={inputClass} aria-label="Course name" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select value={r.gradeYear} onChange={(e) => change(i, { gradeYear: e.target.value })} className={inputClass} aria-label="Grade" data-testid="helper-transcript-grade">
                  <option value="">Pick grade</option>
                  {[9, 10, 11, 12].map((g) => (
                    <option key={g} value={g}>{g}th grade</option>
                  ))}
                </select>
                <select value={r.level} onChange={(e) => change(i, { level: e.target.value })} className={inputClass} aria-label="Level">
                  {COURSE_LEVELS.map((l) => (
                    <option key={l} value={l}>{LEVEL_LABELS[l]}</option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
        {message && <p className="text-sm text-red-600" role="alert">{message}</p>}
        <div className="flex gap-2">
          <QuietButton onClick={() => { setRows(null); setMessage('') }} testId="helper-transcript-discard">Discard</QuietButton>
          <PrimaryButton onClick={() => void saveTicked()} testId="helper-transcript-save">Save ticked courses</PrimaryButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-accent/10 p-3 ring-1 ring-accent/25" data-testid="helper-transcript">
      <p className="text-sm font-medium">Have a transcript?</p>
      {user === null ? (
        <>
          <p className="text-sm text-ink/70">Sign in to let AI read a photo or PDF of your transcript into this list. You can always add courses yourself.</p>
          <button type="button" onClick={onOpenSettings} data-testid="helper-transcript-signin" className="min-h-11 rounded-2xl px-4 text-sm font-semibold text-accent-ink ring-1 ring-accent/50 active:bg-accent/15">
            Sign in to use AI
          </button>
        </>
      ) : warning ? (
        <>
          <p className="text-sm" data-testid="helper-transcript-warning">{TRANSCRIPT_WARNING}</p>
          <div className="flex gap-2">
            <QuietButton onClick={() => setWarning(false)}>Not now</QuietButton>
            <PrimaryButton
              testId="helper-transcript-agree"
              onClick={() => {
                markTranscriptWarningSeen()
                setWarning(false)
                fileInput.current?.click()
              }}
            >
              OK, choose a file
            </PrimaryButton>
          </div>
        </>
      ) : (
        <>
          <button type="button" onClick={start} disabled={busy} data-testid="helper-transcript-start" className="min-h-11 rounded-2xl bg-accent px-4 font-semibold text-white disabled:opacity-50">
            {busy ? 'Reading…' : 'Read my transcript with AI'}
          </button>
          <p className="text-xs text-ink/60">A photo or a PDF. It never runs unless you tap this.</p>
          <CreditsNote />
        </>
      )}
      {message && <p className="text-sm text-red-600" role="alert">{message}</p>}
      <input ref={fileInput} type="file" accept="image/*,application/pdf" className="hidden" data-testid="helper-transcript-input" onChange={(e) => void onFile(e.target.files?.[0])} />
    </div>
  )
}
