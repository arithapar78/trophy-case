// The eight intake screens. Each one only shows fields and reports changes;
// the shell (HelperIntake) checks them and saves.

import { useState } from 'react'
import { gradeFromGradYear, gradeLabel } from '../lib/helperProfile'
import {
  COUNTRY_SUGGESTIONS,
  CURRICULUM_OPTIONS,
  EARLY_OPTIONS,
  HELP_OPTIONS,
  MAJOR_SUGGESTIONS,
  MATTERS_OPTIONS,
  SCALE_OPTIONS,
  SCHOOL_TYPE_OPTIONS,
  SETTING_OPTIONS,
  SIZE_OPTIONS,
  STAGE_OPTIONS,
  SURE_OPTIONS,
  TEST_STATUS_OPTIONS,
  US_STATES,
  WORRY_OPTIONS,
  YES_NO_UNSURE_OPTIONS,
} from '../lib/helperOptions'
import { getPath, type Draft } from '../lib/helperSteps'
import { MAX_HELP_WITH, MAX_MAJORS, MAX_MATTERS, validateHelperProfile } from '../lib/validation'
import { ChoiceGroup, Field, MultiChoice, TextInput, inputClass } from './HelperFields'
import type { HelperProfile } from '../lib/helperTypes'

export interface StepProps {
  draft: Draft
  set: (path: string, value: unknown) => void
  errors: Record<string, string>
}

export default function HelperStepScreen({ stepId, ...props }: StepProps & { stepId: string }) {
  switch (stepId) {
    case 'about':
      return <AboutStep {...props} />
    case 'school':
      return <SchoolStep {...props} />
    case 'grades':
      return <GradesStep {...props} />
    case 'tests':
      return <TestsStep {...props} />
    case 'interests':
      return <InterestsStep {...props} />
    case 'preferences':
      return <PreferencesStep {...props} />
    case 'now':
      return <NowStep {...props} />
    default:
      return <ReviewStep {...props} />
  }
}

function AboutStep({ draft, set, errors }: StepProps) {
  const gradYear = Number(getPath(draft, 'gradYear'))
  const grade = gradeFromGradYear(Number.isInteger(gradYear) ? gradYear : undefined)
  const isUs = ((getPath(draft, 'country') as string | undefined) ?? '').trim().toLowerCase() === 'united states'
  return (
    <div className="flex flex-col gap-4">
      <TextInput id="gradYear" label="Graduation year" inputMode="numeric" placeholder="2028" value={getPath(draft, 'gradYear')} onChange={(v) => set('gradYear', v)} error={errors.gradYear} />
      {grade !== undefined && (
        <p className="-mt-2 text-sm text-accent-ink" data-testid="helper-grade-note">
          That puts you in {gradeLabel(grade)} right now.
        </p>
      )}
      <TextInput id="country" label="Country where you go to school" list="helper-countries" value={getPath(draft, 'country')} onChange={(v) => set('country', v)} error={errors.country} />
      <datalist id="helper-countries">
        {COUNTRY_SUGGESTIONS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <TextInput id="region" label={isUs ? 'State' : 'State or region'} list={isUs ? 'helper-states' : undefined} value={getPath(draft, 'region')} onChange={(v) => set('region', v)} error={errors.region} />
      <datalist id="helper-states">
        {US_STATES.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  )
}

function SchoolStep({ draft, set, errors }: StepProps) {
  return (
    <div className="flex flex-col gap-4">
      <TextInput id="schoolName" label="School name" hint="Stays on this phone. It is never sent to the AI." value={getPath(draft, 'schoolName')} onChange={(v) => set('schoolName', v)} error={errors.schoolName} />
      <ChoiceGroup id="schoolType" label="Type of school" options={SCHOOL_TYPE_OPTIONS} value={getPath(draft, 'schoolType')} onChange={(v) => set('schoolType', v)} error={errors.schoolType} />
      <ChoiceGroup id="curriculum" label="What you study" options={CURRICULUM_OPTIONS} value={getPath(draft, 'curriculum')} onChange={(v) => set('curriculum', v)} error={errors.curriculum} />
    </div>
  )
}

function GradesStep({ draft, set, errors }: StepProps) {
  const scale = getPath(draft, 'gpaScale')
  return (
    <div className="flex flex-col gap-4">
      <ChoiceGroup id="gpaScale" label="How your school grades" options={SCALE_OPTIONS} value={scale} onChange={(v) => set('gpaScale', v)} error={errors.gpaScale} />
      <TextInput id="gpaUnweighted" label="Your GPA (unweighted)" inputMode="decimal" hint="Type it, for example 3.8" value={getPath(draft, 'gpaUnweighted')} onChange={(v) => set('gpaUnweighted', v)} error={errors.gpaUnweighted} />
      <TextInput id="gpaWeighted" label="Your weighted GPA (optional)" inputMode="decimal" hint="Only if your school gives one" value={getPath(draft, 'gpaWeighted')} onChange={(v) => set('gpaWeighted', v)} error={errors.gpaWeighted} />
      <div className="grid grid-cols-2 gap-3">
        <TextInput id="classRank" label="Class rank (optional)" inputMode="numeric" value={getPath(draft, 'classRank')} onChange={(v) => set('classRank', v)} error={errors.classRank} />
        <TextInput id="classSize" label="Class size (optional)" inputMode="numeric" value={getPath(draft, 'classSize')} onChange={(v) => set('classSize', v)} error={errors.classSize} />
      </div>
    </div>
  )
}

function TestBlock({ name, id, draft, set, errors, scores }: StepProps & { name: string; id: 'sat' | 'act' | 'psat'; scores: { key: string; label: string }[] }) {
  const status = getPath(draft, `${id}.status`)
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-ink/[0.03] p-3 ring-1 ring-ink/10">
      <ChoiceGroup id={`${id}-status`} label={name} options={TEST_STATUS_OPTIONS} value={status} onChange={(v) => set(`${id}.status`, v)} error={errors[`${id}.status`]} />
      {status === 'taken' && (
        <div className="grid grid-cols-2 gap-3">
          {scores.map((s) => (
            <TextInput key={s.key} id={`${id}-${s.key}`} label={s.label} inputMode="numeric" value={getPath(draft, `${id}.${s.key}`)} onChange={(v) => set(`${id}.${s.key}`, v)} error={errors[`${id}.${s.key}`]} />
          ))}
        </div>
      )}
      {status === 'planned' && (
        <Field label="Test date" error={errors[`${id}.plannedDate`]}>
          <input type="date" data-testid={`helper-${id}-plannedDate`} value={String(getPath(draft, `${id}.plannedDate`) ?? '')} onChange={(e) => set(`${id}.plannedDate`, e.target.value)} className={inputClass} />
        </Field>
      )}
    </div>
  )
}

function TestsStep(props: StepProps) {
  const { draft, set, errors } = props
  const optional = getPath(draft, 'testOptionalPlan')
  const ENGLISH_OPTIONS = [{ value: 'toefl', label: 'TOEFL' }, { value: 'ielts', label: 'IELTS' }, { value: 'duolingo', label: 'Duolingo' }]
  return (
    <div className="flex flex-col gap-4">
      <TestBlock {...props} name="SAT" id="sat" scores={[{ key: 'readingWriting', label: 'Reading and Writing (200 to 800)' }, { key: 'math', label: 'Math (200 to 800)' }, { key: 'total', label: 'Total (400 to 1600)' }]} />
      <TestBlock {...props} name="ACT" id="act" scores={[{ key: 'composite', label: 'Composite (1 to 36)' }, { key: 'english', label: 'English' }, { key: 'math', label: 'Math' }, { key: 'reading', label: 'Reading' }, { key: 'science', label: 'Science' }]} />
      <TestBlock {...props} name="PSAT" id="psat" scores={[{ key: 'total', label: 'Total (320 to 1520)' }]} />
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input type="checkbox" checked={optional === true} data-testid="helper-testOptionalPlan" onChange={(e) => set('testOptionalPlan', e.target.checked ? true : undefined)} className="h-6 w-6" />
        I plan to apply test-optional
      </label>
      <details className="rounded-2xl bg-ink/[0.03] p-3 ring-1 ring-ink/10">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">International students (optional)</summary>
        <div className="mt-2 flex flex-col gap-3">
          <ChoiceGroup id="englishTest-kind" label="English test" options={ENGLISH_OPTIONS} value={getPath(draft, 'englishTest.kind')} onChange={(v) => set('englishTest.kind', v)} />
          <TextInput id="englishTest-score" label="Score" inputMode="decimal" hint="TOEFL 1 to 6 (or 0 to 120 for older tests), IELTS 0 to 9, Duolingo 10 to 160" value={getPath(draft, 'englishTest.score')} onChange={(v) => set('englishTest.score', v)} error={errors.englishTest} />
          <TextInput id="predictedIb" label="Predicted IB points" inputMode="numeric" value={getPath(draft, 'predictedIb')} onChange={(v) => set('predictedIb', v)} error={errors.predictedIb} />
          <TextInput id="predictedALevels" label="Predicted A-levels" hint="For example A*AA" value={getPath(draft, 'predictedALevels')} onChange={(v) => set('predictedALevels', v)} error={errors.predictedALevels} />
        </div>
      </details>
    </div>
  )
}

function InterestsStep({ draft, set, errors }: StepProps) {
  const [typed, setTyped] = useState('')
  const majors = Array.isArray(getPath(draft, 'majors')) ? (getPath(draft, 'majors') as string[]) : []
  const full = majors.length >= MAX_MAJORS
  const query = typed.trim().toLowerCase()
  const matches = query
    ? MAJOR_SUGGESTIONS.filter((m) => m.toLowerCase().includes(query) && !majors.includes(m)).slice(0, 6)
    : []

  function add(name: string) {
    const clean = name.trim()
    if (!clean || full || majors.some((m) => m.toLowerCase() === clean.toLowerCase())) return
    set('majors', [...majors, clean])
    setTyped('')
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label="Search or type a major" error={errors.majors}>
        <div className="flex gap-2">
          <input
            type="text"
            value={typed}
            disabled={full}
            data-testid="helper-major-input"
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add(typed)
              }
            }}
            className={inputClass}
            placeholder={full ? 'That is three' : 'For example Biology'}
          />
          <button type="button" onClick={() => add(typed)} disabled={full || !typed.trim()} data-testid="helper-major-add" className="min-h-11 shrink-0 rounded-xl bg-accent px-4 font-semibold text-white disabled:opacity-40">
            Add
          </button>
        </div>
      </Field>
      {matches.length > 0 && (
        <div className="-mt-2 flex flex-wrap gap-2" data-testid="helper-major-suggestions">
          {matches.map((m) => (
            <button key={m} type="button" onClick={() => add(m)} className="min-h-11 rounded-full bg-surface px-4 text-sm ring-1 ring-ink/20 active:bg-ink/5">
              {m}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2" data-testid="helper-majors">
        {majors.map((m) => (
          <button key={m} type="button" aria-label={`Remove ${m}`} onClick={() => set('majors', majors.filter((x) => x !== m))} className="min-h-11 rounded-full bg-accent px-4 text-sm font-medium text-white">
            {m} ✕
          </button>
        ))}
        {majors.length === 0 && <p className="text-sm text-ink/60">Nothing picked yet.</p>}
      </div>
      <ChoiceGroup id="majorsSure" label="How sure are you?" options={SURE_OPTIONS} value={getPath(draft, 'majorsSure')} onChange={(v) => set('majorsSure', v)} error={errors.majorsSure} />
    </div>
  )
}

function PreferencesStep({ draft, set, errors }: StepProps) {
  const countries = typeof getPath(draft, 'preferredCountries') === 'object' ? ((getPath(draft, 'preferredCountries') as string[] | undefined) ?? []) : []
  const quick = ['United States', 'United Kingdom', 'Canada']
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2" data-testid="helper-preferredCountries">
        <legend className="mb-1 text-sm font-medium">Where would you study?</legend>
        <div className="flex flex-wrap gap-2">
          {quick.map((c) => {
            const on = countries.includes(c)
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => set('preferredCountries', on ? countries.filter((x) => x !== c) : [...countries, c])} className={`min-h-11 rounded-full px-4 text-sm font-medium ring-1 ${on ? 'bg-accent text-white ring-accent' : 'bg-surface ring-ink/20'}`}>
                {c}
              </button>
            )
          })}
        </div>
        {errors.preferredCountries && <span className="text-sm text-red-600" role="alert">{errors.preferredCountries}</span>}
      </fieldset>
      <ChoiceGroup id="sizePreference" label="School size" options={SIZE_OPTIONS} value={getPath(draft, 'sizePreference')} onChange={(v) => set('sizePreference', v)} error={errors.sizePreference} />
      <ChoiceGroup id="settingPreference" label="Where it is" options={SETTING_OPTIONS} value={getPath(draft, 'settingPreference')} onChange={(v) => set('settingPreference', v)} error={errors.settingPreference} />
      <TextInput id="yearlyBudgetUsd" label="Most your family could pay a year, in US dollars (optional)" inputMode="numeric" value={getPath(draft, 'yearlyBudgetUsd')} onChange={(v) => set('yearlyBudgetUsd', v)} error={errors.yearlyBudgetUsd} />
      <ChoiceGroup id="needsAid" label="Will you need financial aid?" options={YES_NO_UNSURE_OPTIONS} value={getPath(draft, 'needsAid')} onChange={(v) => set('needsAid', v)} error={errors.needsAid} />
      <ChoiceGroup id="earlyInterest" label="Applying early?" options={EARLY_OPTIONS} value={getPath(draft, 'earlyInterest')} onChange={(v) => set('earlyInterest', v)} error={errors.earlyInterest} />
      <MultiChoice id="matters" label="What matters most" options={MATTERS_OPTIONS} max={MAX_MATTERS} value={getPath(draft, 'matters')} onChange={(v) => set('matters', v)} error={errors.matters} />
    </div>
  )
}

function NowStep({ draft, set, errors }: StepProps) {
  return (
    <div className="flex flex-col gap-4">
      <ChoiceGroup id="stage" label="Where are you?" options={STAGE_OPTIONS} value={getPath(draft, 'stage')} onChange={(v) => set('stage', v)} error={errors.stage} />
      <ChoiceGroup id="applyingThisYear" label="Are you applying this school year?" options={YES_NO_UNSURE_OPTIONS} value={getPath(draft, 'applyingThisYear')} onChange={(v) => set('applyingThisYear', v)} error={errors.applyingThisYear} />
      <MultiChoice id="helpWith" label="What do you want the most help with?" options={HELP_OPTIONS} max={MAX_HELP_WITH} value={getPath(draft, 'helpWith')} onChange={(v) => set('helpWith', v)} error={errors.helpWith} />
      <ChoiceGroup id="worry" label="What worries you most?" options={WORRY_OPTIONS} value={getPath(draft, 'worry')} onChange={(v) => set('worry', v)} error={errors.worry} />
    </div>
  )
}

// Reads the draft back as plain sentences so the student can check it.
export function summaryLines(profile: HelperProfile): string[] {
  const lines: string[] = []
  const grade = gradeFromGradYear(profile.gradYear)
  if (profile.gradYear) lines.push(`Graduating ${profile.gradYear}${grade ? ` (${gradeLabel(grade)} now)` : ''}`)
  if (profile.country || profile.region) lines.push([profile.region, profile.country].filter(Boolean).join(', '))
  if (profile.gpaUnweighted !== undefined) lines.push(`GPA ${profile.gpaUnweighted}${profile.gpaWeighted !== undefined ? ` (${profile.gpaWeighted} weighted)` : ''}${profile.gpaScale ? ` on the ${profile.gpaScale} scale` : ''}`)
  if (profile.sat?.status === 'taken') lines.push(`SAT ${profile.sat.total ?? [profile.sat.readingWriting, profile.sat.math].filter((n) => n !== undefined).join(' + ')}`)
  if (profile.act?.composite !== undefined) lines.push(`ACT ${profile.act.composite}`)
  if (profile.majors?.length) lines.push(`Interested in ${profile.majors.join(', ')}`)
  return lines
}

function ReviewStep({ draft }: StepProps) {
  const lines = summaryLines(validateHelperProfile(draft).value)
  return (
    <div className="flex flex-col gap-3" data-testid="helper-review">
      {lines.length === 0 ? (
        <p className="text-sm text-ink/70">You skipped everything, which is fine. Add what you know any time from Helper settings.</p>
      ) : (
        <ul className="flex flex-col gap-1 rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10">
          {lines.map((l) => (
            <li key={l}>• {l}</li>
          ))}
        </ul>
      )}
      <p className="text-sm text-ink/70">Everything stays on this phone.</p>
    </div>
  )
}
