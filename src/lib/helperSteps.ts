// Phase 20, Feature 39: the order of the intake screens, which answers each
// one owns, and the tiny helpers for editing a draft. Plain data and pure
// functions, so the order and the error filtering can be tested.

import type { HelperProfile } from './helperTypes'

export type Draft = Record<string, unknown>

export interface IntakeStep {
  id: string
  title: string
  intro: string
  fields: string[] // the answers on this screen; a nested one is named by its first part ("sat")
}

export const INTAKE_STEPS: IntakeStep[] = [
  { id: 'about', title: 'About you', intro: 'This sets your grade and your timeline.', fields: ['gradYear', 'country', 'region'] },
  { id: 'school', title: 'Your school', intro: 'So the Helper knows what kind of school you go to.', fields: ['schoolName', 'schoolType', 'curriculum'] },
  { id: 'grades', title: 'Your grades', intro: 'Use your current overall average. Skip anything you are not sure of.', fields: ['gpaScale', 'gpaUnweighted', 'gpaWeighted', 'classRank', 'classSize'] },
  {
    id: 'tests',
    title: 'Tests',
    intro: 'Where are you with the SAT and ACT? You can add scores now or later.',
    fields: ['sat', 'act', 'psat', 'testOptionalPlan', 'englishTest', 'predictedIb', 'predictedALevels'],
  },
  { id: 'interests', title: 'What you might study', intro: 'Pick up to three. It is fine to be undecided.', fields: ['majors', 'majorsSure'] },
  {
    id: 'preferences',
    title: 'What you want in a college',
    intro: 'Tap what fits. None of this is a promise.',
    fields: ['preferredCountries', 'sizePreference', 'settingPreference', 'yearlyBudgetUsd', 'needsAid', 'earlyInterest', 'matters'],
  },
  { id: 'now', title: 'Where you are right now', intro: 'This helps the Helper start with what matters to you.', fields: ['stage', 'applyingThisYear', 'helpWith', 'worry'] },
  { id: 'review', title: 'All set', intro: 'Here is what you told us. You can change any of it later.', fields: [] },
]

export const INTAKE_STEP_COUNT = INTAKE_STEPS.length

// Only the messages that belong to this screen. An answer on another screen
// that was already saved can never block this one.
export function errorsForStep(step: IntakeStep, errors: Record<string, string>): Record<string, string> {
  const own: Record<string, string> = {}
  for (const [path, message] of Object.entries(errors)) {
    const top = path.split('.')[0]
    if (step.fields.includes(top)) own[path] = message
  }
  return own
}

export function getPath(draft: Draft, path: string): unknown {
  let here: unknown = draft
  for (const part of path.split('.')) {
    if (typeof here !== 'object' || here === null) return undefined
    here = (here as Draft)[part]
  }
  return here
}

// A new draft with one answer changed. Never edits the old one.
export function setPath(draft: Draft, path: string, value: unknown): Draft {
  const [first, ...rest] = path.split('.')
  if (rest.length === 0) return { ...draft, [first]: value }
  const inner = typeof draft[first] === 'object' && draft[first] !== null ? (draft[first] as Draft) : {}
  return { ...draft, [first]: setPath(inner, rest.join('.'), value) }
}

export function draftFromProfile(profile: HelperProfile): Draft {
  return JSON.parse(JSON.stringify(profile)) as Draft
}

// How many of the answerable screens have at least one answer (for the review).
export function answeredFields(profile: HelperProfile, step: IntakeStep): string[] {
  return step.fields.filter((f) => {
    const v = (profile as Record<string, unknown>)[f]
    return v !== undefined && !(Array.isArray(v) && v.length === 0)
  })
}
