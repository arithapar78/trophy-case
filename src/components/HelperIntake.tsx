import { useEffect, useState } from 'react'
import HelperStepScreen from './HelperIntakeSteps'
import { PrimaryButton, QuietButton } from './HelperFields'
import { getHelperProfile, saveHelperProfile } from '../lib/helperProfile'
import { INTAKE_STEPS, INTAKE_STEP_COUNT, draftFromProfile, errorsForStep, setPath, type Draft } from '../lib/helperSteps'
import { validateHelperProfile } from '../lib/validation'

interface Props {
  // "first" walks through every screen; "edit" changes one screen from Helper settings.
  mode: 'first' | 'edit'
  startStep?: number
  onClose: () => void
}

// The intake: one short screen at a time, Back and Continue, and Skip on every
// one. Continue checks this screen's answers and saves them; Skip throws away
// what was typed on this screen and moves on.
export default function HelperIntake({ mode, startStep = 0, onClose }: Props) {
  const [step, setStep] = useState(startStep)
  const [draft, setDraft] = useState<Draft | undefined>(undefined)
  const [atEntry, setAtEntry] = useState<Draft>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let alive = true
    getHelperProfile().then((p) => {
      if (!alive) return
      const d = draftFromProfile(p)
      setDraft(d)
      setAtEntry(d)
    })
    return () => {
      alive = false
    }
  }, [])

  if (!draft) return <p className="text-sm text-ink/60">Loading…</p>

  const current = INTAKE_STEPS[step]
  const isLast = step === INTAKE_STEP_COUNT - 1

  function goTo(next: number) {
    setErrors({})
    setProblem('')
    setStep(next)
    setAtEntry(draft ?? {})
  }

  function advance() {
    if (mode === 'edit' || isLast) onClose()
    else goTo(step + 1)
  }

  async function onContinue() {
    if (!draft) return
    const mine = errorsForStep(current, validateHelperProfile(draft).errors)
    if (Object.keys(mine).length > 0) {
      setErrors(mine)
      return
    }
    // Save whatever passes now; a screen with nothing typed is fine.
    const result = await saveHelperProfile(draft).catch(() => undefined)
    if (!result) {
      setProblem("Something went wrong saving that, so nothing was changed. Try once more.")
      return
    }
    if (!result.ok) {
      const own = errorsForStep(current, result.errors)
      setErrors(own)
      if (Object.keys(own).length === 0) setProblem("One of your earlier answers doesn't look right, so nothing was saved. Tap Back to fix it.")
      return
    }
    advance()
  }

  function onSkip() {
    setDraft(atEntry)
    advance()
  }

  function onBack() {
    setDraft(atEntry)
    if (step > 0) goTo(step - 1)
  }

  return (
    <section className="flex flex-col gap-4" data-testid="helper-intake" aria-labelledby="helper-step-title">
      {mode === 'first' && (
        <div>
          <p className="text-sm font-medium text-ink/70" data-testid="helper-step-count">
            Step {step + 1} of {INTAKE_STEP_COUNT}
          </p>
          <div role="progressbar" aria-valuemin={1} aria-valuemax={INTAKE_STEP_COUNT} aria-valuenow={step + 1} className="mt-1 h-2 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((step + 1) / INTAKE_STEP_COUNT) * 100}%` }} />
          </div>
        </div>
      )}
      <div>
        <h2 id="helper-step-title" className="text-xl font-semibold">
          {current.title}
        </h2>
        <p className="mt-1 text-sm text-ink/70">{current.intro}</p>
      </div>

      <HelperStepScreen stepId={current.id} draft={draft} set={(path, value) => setDraft(setPath(draft, path, value))} errors={errors} />

      {problem && (
        <p className="text-sm text-red-600" role="alert">
          {problem}
        </p>
      )}

      <div className="sticky bottom-0 -mx-1 flex flex-col gap-2 bg-page/95 px-1 pb-2 pt-2 backdrop-blur">
        <div className="flex gap-2">
          {mode === 'first' && step > 0 && <QuietButton onClick={onBack} testId="helper-back">Back</QuietButton>}
          {mode === 'edit' && <QuietButton onClick={onClose} testId="helper-cancel">Cancel</QuietButton>}
          <PrimaryButton onClick={() => void onContinue()} testId="helper-continue">
            {mode === 'edit' ? 'Save' : isLast ? 'Finish' : 'Continue'}
          </PrimaryButton>
        </div>
        {!isLast && mode === 'first' && (
          <button type="button" onClick={onSkip} data-testid="helper-skip" className="min-h-11 text-sm font-medium text-ink/70 underline">
            Skip for now
          </button>
        )}
      </div>
    </section>
  )
}
