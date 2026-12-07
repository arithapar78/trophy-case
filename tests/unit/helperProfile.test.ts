// Phase 20, Feature 39: the intake rules (T20.9) and the grade (T20.10).

import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db'
import { getHelperProfile, gradeFromGradYear, gradeLabel, saveHelperProfile, updateHelperProfile } from '../../src/lib/helperProfile'
import { cleanActivityTags, cleanCourses, validateCourse, validateHelperProfile } from '../../src/lib/validation'

describe('T20.9 intake validation', () => {
  it('accepts an empty profile: every answer can be skipped', () => {
    const r = validateHelperProfile({})
    expect(r.ok).toBe(true)
    expect(r.value).toEqual({})
  })

  it('keeps good answers exactly and turns number text into numbers', () => {
    const r = validateHelperProfile({ gradYear: '2028', gpaScale: '4.0', gpaUnweighted: '3.8', sat: { status: 'taken', math: '700' } })
    expect(r.ok).toBe(true)
    expect(r.value).toMatchObject({ gradYear: 2028, gpaScale: '4.0', gpaUnweighted: 3.8, sat: { status: 'taken', math: 700 } })
  })

  it('checks the GPA against the scale chosen', () => {
    expect(validateHelperProfile({ gpaScale: '4.0', gpaUnweighted: 4.2 }).errors.gpaUnweighted).toBeTruthy()
    expect(validateHelperProfile({ gpaScale: '5.0', gpaUnweighted: 4.2 }).ok).toBe(true)
    expect(validateHelperProfile({ gpaScale: '100', gpaUnweighted: 101 }).errors.gpaUnweighted).toBeTruthy()
    expect(validateHelperProfile({ gpaScale: 'ib45', gpaUnweighted: 46 }).errors.gpaUnweighted).toBeTruthy()
    expect(validateHelperProfile({ gpaScale: '4.0', gpaUnweighted: -1 }).errors.gpaUnweighted).toBeTruthy()
  })

  it('lets a weighted GPA run above 4.0 but never below the unweighted one', () => {
    expect(validateHelperProfile({ gpaScale: '4.0', gpaUnweighted: 3.9, gpaWeighted: 4.6 }).ok).toBe(true)
    expect(validateHelperProfile({ gpaScale: '4.0', gpaUnweighted: 3.9, gpaWeighted: 3.5 }).errors.gpaWeighted).toBeTruthy()
  })

  it('checks SAT sections 200 to 800 and total 400 to 1600', () => {
    expect(validateHelperProfile({ sat: { math: 199 } }).errors['sat.math']).toBeTruthy()
    expect(validateHelperProfile({ sat: { math: 801 } }).errors['sat.math']).toBeTruthy()
    expect(validateHelperProfile({ sat: { readingWriting: 800, math: 200 } }).ok).toBe(true)
    expect(validateHelperProfile({ sat: { total: 399 } }).errors['sat.total']).toBeTruthy()
    expect(validateHelperProfile({ sat: { total: 1601 } }).errors['sat.total']).toBeTruthy()
    expect(validateHelperProfile({ sat: { total: 1600 } }).ok).toBe(true)
  })

  it('checks ACT 1 to 36, whole numbers only', () => {
    expect(validateHelperProfile({ act: { composite: 0 } }).errors['act.composite']).toBeTruthy()
    expect(validateHelperProfile({ act: { composite: 37 } }).errors['act.composite']).toBeTruthy()
    expect(validateHelperProfile({ act: { composite: 30.5 } }).errors['act.composite']).toBeTruthy()
    expect(validateHelperProfile({ act: { composite: 36, science: 1 } }).ok).toBe(true)
  })

  it('checks AP scores 1 to 5, and only on an AP course already taken', () => {
    expect(validateCourse({ name: 'AP Biology', gradeYear: 11, level: 'ap', apScore: 5 }, 'c1').ok).toBe(true)
    expect(validateCourse({ name: 'AP Biology', gradeYear: 11, level: 'ap', apScore: 6 }, 'c1').ok).toBe(false)
    expect(validateCourse({ name: 'AP Biology', gradeYear: 11, level: 'ap', apScore: 0 }, 'c1').ok).toBe(false)
    expect(validateCourse({ name: 'Biology', gradeYear: 11, level: 'honors', apScore: 4 }, 'c1').ok).toBe(false)
    expect(validateCourse({ name: 'AP Biology', gradeYear: 12, level: 'ap', planned: true, apScore: 4 }, 'c1').ok).toBe(false)
  })

  it('checks the PSAT/NMSQT total: 320 to 1520 (College Board)', () => {
    expect(validateHelperProfile({ psat: { total: 319 } }).errors['psat.total']).toBeTruthy()
    expect(validateHelperProfile({ psat: { total: 1521 } }).errors['psat.total']).toBeTruthy()
    expect(validateHelperProfile({ psat: { total: 320 } }).ok).toBe(true)
    expect(validateHelperProfile({ psat: { total: 1520 } }).ok).toBe(true)
  })

  it('checks TOEFL: 1 to 6 in half steps since January 2026, 0 to 120 for older tests (ETS)', () => {
    const toefl = (score: unknown) => validateHelperProfile({ englishTest: { kind: 'toefl', score } })
    expect(toefl(1).ok && toefl(5.5).ok && toefl(6).ok).toBe(true)
    expect(toefl(100).value.englishTest).toEqual({ kind: 'toefl', score: 100 })
    expect(toefl(120).ok).toBe(true)
    for (const bad of [0, 0.5, 4.3, 6.5, 121, -1, 'ten']) expect(toefl(bad).errors.englishTest, String(bad)).toBeTruthy()
  })

  it('checks IELTS: 0 to 9 in half bands (ielts.org)', () => {
    const ielts = (score: unknown) => validateHelperProfile({ englishTest: { kind: 'ielts', score } })
    expect(ielts(0).ok && ielts(6.5).ok && ielts(9).ok).toBe(true)
    for (const bad of [9.5, -0.5, 6.3, 70]) expect(ielts(bad).errors.englishTest, String(bad)).toBeTruthy()
  })

  it('checks Duolingo: whole numbers 10 to 160 (Duolingo English Test)', () => {
    const duo = (score: unknown) => validateHelperProfile({ englishTest: { kind: 'duolingo', score } })
    expect(duo(10).ok && duo(112).ok && duo(160).ok).toBe(true)
    for (const bad of [9, 161, 100.5]) expect(duo(bad).errors.englishTest, String(bad)).toBeTruthy()
  })

  it('an English score needs to say which test, and an old free-text one is ignored quietly', () => {
    expect(validateHelperProfile({ englishTest: { score: 100 } }).errors.englishTest).toBeTruthy()
    const old = validateHelperProfile({ gradYear: 2028, englishTest: 'TOEFL 100' })
    expect(old.ok).toBe(true)
    expect(old.value).toEqual({ gradYear: 2028 })
  })

  it('checks the graduation year range and that it is whole', () => {
    expect(validateHelperProfile({ gradYear: 2019 }).errors.gradYear).toBeTruthy()
    expect(validateHelperProfile({ gradYear: 2046 }).errors.gradYear).toBeTruthy()
    expect(validateHelperProfile({ gradYear: 2027.5 }).errors.gradYear).toBeTruthy()
    expect(validateHelperProfile({ gradYear: 'soon' }).errors.gradYear).toBeTruthy()
    expect(validateHelperProfile({ gradYear: 2028 }).ok).toBe(true)
  })

  it('allows up to 3 majors, and not 4', () => {
    expect(validateHelperProfile({ majors: ['Biology', 'Art', 'Law'] }).ok).toBe(true)
    expect(validateHelperProfile({ majors: ['Biology', 'Art', 'Law', 'Music'] }).errors.majors).toBeTruthy()
  })

  it('allows up to 3 priorities and 3 things to get help with', () => {
    expect(validateHelperProfile({ matters: ['cost', 'size', 'location', 'campus-life'] }).errors.matters).toBeTruthy()
    expect(validateHelperProfile({ helpWith: ['essays', 'tests', 'chances', 'deadlines'] }).errors.helpWith).toBeTruthy()
  })

  it('rejects a choice that is not on the menu and a date that is not real', () => {
    expect(validateHelperProfile({ schoolType: 'castle' }).errors.schoolType).toBeTruthy()
    expect(validateHelperProfile({ sat: { plannedDate: '2027-02-30' } }).errors['sat.plannedDate']).toBeTruthy()
    expect(validateHelperProfile({ sat: { status: 'planned', plannedDate: '2027-03-13' } }).ok).toBe(true)
  })

  it('rejects a rank bigger than the class', () => {
    expect(validateHelperProfile({ classRank: 300, classSize: 200 }).errors.classRank).toBeTruthy()
  })

  it('on a bad value says why, and leaves that value out instead of repairing it', () => {
    const r = validateHelperProfile({ gradYear: 2028, sat: { math: 9000 } })
    expect(r.ok).toBe(false)
    expect(r.errors['sat.math']).toMatch(/200 to 800/)
    expect(r.value.gradYear).toBe(2028)
    expect(r.value.sat).toBeUndefined()
  })

  it('predicted A-levels: letters only', () => {
    expect(validateHelperProfile({ predictedALevels: 'a*aa' }).value.predictedALevels).toBe('A*AA')
    expect(validateHelperProfile({ predictedALevels: 'XYZ' }).errors.predictedALevels).toBeTruthy()
  })

  it('keeps nothing from a damaged value (not an object, wrong types)', () => {
    expect(validateHelperProfile('hello').value).toEqual({})
    expect(validateHelperProfile(null).value).toEqual({})
    expect(validateHelperProfile({ majors: 'Biology' }).errors.majors).toBeTruthy()
  })

  it('cleans courses and tags the same way on import: bad ones are dropped', () => {
    const courses = cleanCourses([
      { id: 'a', name: 'AP Calculus', gradeYear: 11, level: 'ap', planned: false, apScore: 4 },
      { id: 'b', name: '', gradeYear: 11, level: 'ap' },
      { name: 'No id', gradeYear: 10, level: 'regular' },
    ])
    expect(courses.map((c) => c.id)).toEqual(['a'])
    const tags = cleanActivityTags(
      [
        { achievementId: 'x', tier: 2, impact: 'award' },
        { achievementId: 'y', tier: 9, impact: 'award' },
        { achievementId: 'gone', tier: 1, impact: 'work' },
      ],
      new Set(['x', 'y']),
    )
    expect(tags).toEqual([{ achievementId: 'x', tier: 2, impact: 'award' }])
  })
})

describe('T20.10 grade from graduation year', () => {
  const dec2026 = new Date(2026, 11, 7)

  it('a student graduating in 2028 is in 11th grade in December 2026', () => {
    expect(gradeFromGradYear(2028, dec2026)).toBe(11)
  })

  it('moves up on 1 August, not before', () => {
    expect(gradeFromGradYear(2028, new Date(2027, 6, 31))).toBe(11) // 31 July 2027
    expect(gradeFromGradYear(2028, new Date(2027, 7, 1))).toBe(12) // 1 August 2027
  })

  it('works for every high school grade', () => {
    expect(gradeFromGradYear(2027, dec2026)).toBe(12)
    expect(gradeFromGradYear(2029, dec2026)).toBe(10)
    expect(gradeFromGradYear(2030, dec2026)).toBe(9)
  })

  it('gives no grade, not a guess, for a year already past or too far away', () => {
    expect(gradeFromGradYear(2026, dec2026)).toBeUndefined()
    expect(gradeFromGradYear(2025, dec2026)).toBeUndefined()
    expect(gradeFromGradYear(2034, dec2026)).toBeUndefined()
    expect(gradeFromGradYear(undefined, dec2026)).toBeUndefined()
    expect(gradeFromGradYear(2028.5, dec2026)).toBeUndefined()
  })

  it('the past is only past once the school year ends: a May 2027 senior is still in 12th grade', () => {
    expect(gradeFromGradYear(2027, new Date(2027, 4, 15))).toBe(12)
    expect(gradeFromGradYear(2027, new Date(2027, 7, 1))).toBeUndefined()
  })

  it('words the grade for the screen', () => {
    expect(gradeLabel(9)).toBe('9th grade')
    expect(gradeLabel(11)).toBe('11th grade')
    expect(gradeLabel(12)).toBe('12th grade')
    expect(gradeLabel(undefined)).toBe('')
  })
})

describe('saving the intake', () => {
  beforeEach(async () => {
    await db.settings.clear()
  })

  it('saves and reads back what passed', async () => {
    const saved = await saveHelperProfile({ gradYear: 2028, gpaScale: '4.0', gpaUnweighted: 3.7 }, 123)
    expect(saved.ok).toBe(true)
    expect(await getHelperProfile()).toEqual({ gradYear: 2028, gpaScale: '4.0', gpaUnweighted: 3.7, updatedAt: 123 })
  })

  it('a bad value saves nothing and returns a message', async () => {
    await saveHelperProfile({ gradYear: 2028 })
    const bad = await saveHelperProfile({ gradYear: 2028, sat: { math: 5 } })
    expect(bad.ok).toBe(false)
    expect((await getHelperProfile()).sat).toBeUndefined()
  })

  it('updating one screen keeps the answers from the others', async () => {
    await saveHelperProfile({ gradYear: 2028 })
    await updateHelperProfile({ majors: ['Biology'] })
    expect(await getHelperProfile()).toMatchObject({ gradYear: 2028, majors: ['Biology'] })
  })

  it('a damaged saved row reads back as only its valid parts', async () => {
    await db.settings.put({ key: 'helperProfile', value: { gradYear: 2028, sat: { math: 99999 }, schoolType: 'castle' } })
    expect(await getHelperProfile()).toEqual({ gradYear: 2028 })
  })
})
