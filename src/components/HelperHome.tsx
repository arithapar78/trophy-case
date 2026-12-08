import { useEffect, useState } from 'react'
import { summaryLines } from './HelperIntakeSteps'
import { gradeFromGradYear, gradeLabel, watchHelperProfile } from '../lib/helperProfile'
import { INTAKE_STEPS, answeredFields } from '../lib/helperSteps'
import type { HelperProfile } from '../lib/helperTypes'

// What the Helper shows once the intake has been started: a short summary
// and a way back into any screen ("Helper settings"). The college list and
// the rest arrive in later steps of Phase 20.
export type HelperPanel = 'courses' | 'activities' | 'context' | 'colleges' | 'next' | 'tests' | 'ap' | 'essay'

export default function HelperHome({ onEdit, onStart, onOpenPanel }: { onEdit: (step: number) => void; onStart: () => void; onOpenPanel: (panel: HelperPanel) => void }) {
  const [profile, setProfile] = useState<HelperProfile | undefined>(undefined)

  // Stays in step with the saved answers, even if they change behind this screen.
  useEffect(() => watchHelperProfile(setProfile), [])

  if (!profile) return <p className="text-sm text-ink/60">Loading…</p>

  const started = profile.updatedAt !== undefined
  if (!started) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10" data-testid="helper-open">
        <p className="text-sm font-medium">Tell the Helper about you</p>
        <p className="text-sm text-ink/70">A few quick questions, one at a time. You can skip any of them. Everything stays on this phone.</p>
        <button type="button" onClick={onStart} data-testid="helper-start" className="min-h-12 rounded-2xl bg-accent px-4 font-semibold text-white active:scale-[0.98]">
          Get started
        </button>
      </div>
    )
  }

  const grade = gradeFromGradYear(profile.gradYear)
  const lines = summaryLines(profile)
  return (
    <div className="flex flex-col gap-4" data-testid="helper-open">
      <div className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10" data-testid="helper-home">
        <p className="text-sm font-medium">{grade ? `You're in ${gradeLabel(grade)}` : 'Your answers'}</p>
        {lines.length > 0 ? (
          <ul className="mt-1 text-sm text-ink/70">
            {lines.map((l) => (
              <li key={l}>• {l}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-ink/70">Nothing added yet.</p>
        )}
      </div>

      <button type="button" onClick={() => onOpenPanel('colleges')} data-testid="helper-open-colleges" className="min-h-12 rounded-2xl bg-accent px-4 font-semibold text-white active:scale-[0.98]">
        My college list
      </button>

      <section aria-labelledby="helper-tools-title" data-testid="helper-tools">
        <h3 id="helper-tools-title" className="text-sm font-semibold">Plan ahead</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {([['next', 'What to do next'], ['tests', 'Tests and study plan'], ['ap', 'AP planning'], ['essay', 'Essay help']] as const).map(([id, label]) => (
            <li key={id}>
              <button type="button" onClick={() => onOpenPanel(id)} data-testid={`helper-open-${id}`} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-left ring-1 ring-ink/15 active:bg-ink/5">
                <span className="font-medium">{label}</span>
                <span className="text-sm text-ink/60">Open</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="helper-more-title" data-testid="helper-more">
        <h3 id="helper-more-title" className="text-sm font-semibold">Add more detail</h3>
        <p className="text-sm text-ink/70">Optional. The more you add, the sharper your list gets.</p>
        <ul className="mt-2 flex flex-col gap-2">
          {([['courses', 'Courses and AP scores'], ['activities', 'Your activities'], ['context', 'Where you live']] as const).map(([id, label]) => (
            <li key={id}>
              <button type="button" onClick={() => onOpenPanel(id)} data-testid={`helper-open-${id}`} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-left ring-1 ring-ink/15 active:bg-ink/5">
                <span className="font-medium">{label}</span>
                <span className="text-sm text-ink/60">Open</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="helper-settings-title" data-testid="helper-settings">
        <h3 id="helper-settings-title" className="text-sm font-semibold">Helper settings</h3>
        <p className="text-sm text-ink/70">Change any answer. Nothing leaves this phone.</p>
        <ul className="mt-2 flex flex-col gap-2">
          {INTAKE_STEPS.slice(0, -1).map((step, index) => {
            const count = answeredFields(profile, step).length
            return (
              <li key={step.id}>
                <button type="button" onClick={() => onEdit(index)} data-testid={`helper-edit-${step.id}`} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-left ring-1 ring-ink/15 active:bg-ink/5">
                  <span className="font-medium">{step.title}</span>
                  <span className="text-sm text-ink/60">{count > 0 ? 'Edit' : 'Add'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
