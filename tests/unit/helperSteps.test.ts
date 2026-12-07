// Phase 20, Feature 39: the order of the intake screens and the draft helpers.

import { describe, expect, it } from 'vitest'
import { INTAKE_STEPS, answeredFields, draftFromProfile, errorsForStep, getPath, setPath } from '../../src/lib/helperSteps'
import { validateHelperProfile } from '../../src/lib/validation'

describe('the intake screens', () => {
  it('are eight, in the order the requirements list, and the last is the review', () => {
    expect(INTAKE_STEPS.map((s) => s.id)).toEqual(['about', 'school', 'grades', 'tests', 'interests', 'preferences', 'now', 'review'])
  })

  it('together own every answer exactly once', () => {
    const owned = INTAKE_STEPS.flatMap((s) => s.fields)
    expect(new Set(owned).size).toBe(owned.length)
    // Everything validation can return (except the save time) is on some screen,
    // except the optional context that Part 2 asks for.
    const full = validateHelperProfile({
      gradYear: 2028, country: 'x', region: 'x', schoolName: 'x', schoolType: 'public', curriculum: 'us', gpaScale: '4.0',
      gpaUnweighted: 3, gpaWeighted: 3.5, classRank: 1, classSize: 2, sat: { status: 'none' }, act: { status: 'none' },
      psat: { status: 'none' }, testOptionalPlan: true, englishTest: { kind: 'ielts', score: 7 }, predictedIb: 30, predictedALevels: 'AAA',
      majors: ['x'], majorsSure: 'sure', preferredCountries: ['x'], sizePreference: 'any', settingPreference: 'any',
      yearlyBudgetUsd: 1, needsAid: 'no', earlyInterest: 'regular', matters: ['cost'], stage: 'exploring',
      applyingThisYear: 'yes', helpWith: ['essays'], worry: 'grades',
    })
    expect(full.ok).toBe(true)
    const missing = Object.keys(full.value).filter((k) => !owned.includes(k))
    expect(missing).toEqual([])
  })
})

describe('only this screen is told about its own mistakes', () => {
  const grades = INTAKE_STEPS.find((s) => s.id === 'grades')!
  const tests = INTAKE_STEPS.find((s) => s.id === 'tests')!
  const errors = { gpaUnweighted: 'bad gpa', 'sat.math': 'bad sat' }

  it('keeps the grades message on the grades screen', () => {
    expect(errorsForStep(grades, errors)).toEqual({ gpaUnweighted: 'bad gpa' })
  })

  it('keeps a nested SAT message on the tests screen', () => {
    expect(errorsForStep(tests, errors)).toEqual({ 'sat.math': 'bad sat' })
  })
})

describe('draft helpers', () => {
  it('sets a nested answer without touching the old draft', () => {
    const before = { sat: { status: 'taken' } }
    const after = setPath(before, 'sat.math', '700')
    expect(after).toEqual({ sat: { status: 'taken', math: '700' } })
    expect(before).toEqual({ sat: { status: 'taken' } })
  })

  it('creates the parent when it is missing, and reads it back', () => {
    const d = setPath({}, 'act.composite', '30')
    expect(getPath(d, 'act.composite')).toBe('30')
    expect(getPath(d, 'act.science')).toBeUndefined()
    expect(getPath({}, 'sat.math')).toBeUndefined()
  })

  it('a copy of a saved profile can be edited freely', () => {
    const saved = { gradYear: 2028, majors: ['Art'] }
    const draft = draftFromProfile(saved)
    ;(draft.majors as string[]).push('Law')
    expect(saved.majors).toEqual(['Art'])
  })

  it('counts a screen as answered when any of its answers exist', () => {
    const about = INTAKE_STEPS[0]
    expect(answeredFields({}, about)).toEqual([])
    expect(answeredFields({ gradYear: 2028 }, about)).toEqual(['gradYear'])
    expect(answeredFields({ majors: [] }, INTAKE_STEPS[4])).toEqual([])
  })
})
