import { describe, expect, it } from 'vitest'
import { apSuggestions, GENERAL_APS } from '../../src/lib/apPlanning'
import { improveCandidates, improveNext, MAX_TIPS, type TipInput } from '../../src/lib/helperTips'
import { TIMELINE, isTimelineGrade } from '../../src/lib/helperTimeline'
import { studyPlan } from '../../src/lib/studyPlan'
import { allFacts, datesSource, factsNeedRefresh, upcomingApWindows, upcomingTestDates } from '../../src/lib/testFacts'
import facts from '../../src/data/helper/test-facts.json'
import type { Course } from '../../src/lib/helperTypes'

const NOW = new Date('2026-12-07T12:00:00')

describe('facts file (T20.15)', () => {
  it('every line has a source URL, a year and a checked date', () => {
    for (const f of allFacts()) {
      expect(f.source.url).toMatch(/^https:\/\//)
      expect(f.source.year).not.toBe('')
      expect(f.source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    for (const k of ['sat', 'act', 'ap'] as const) {
      const s = datesSource(k)
      expect(s.url).toMatch(/^https:\/\//)
      expect(s.year).not.toBe('')
      expect(s.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
  it('hides a past test date', () => {
    const sat = upcomingTestDates('sat', NOW).map((d) => d.date)
    expect(sat).not.toContain('2026-12-05')
    expect(sat[0]).toBe('2027-03-06')
    expect(upcomingTestDates('act', NOW).map((d) => d.date)).not.toContain('2026-10-17')
    expect(upcomingApWindows(new Date('2027-05-12T12:00:00')).map((w) => w.start)).toEqual(['2027-05-10'])
  })
  it('asks for a refresh only after 30 June 2027', () => {
    expect(factsNeedRefresh(new Date('2027-06-30T12:00:00'))).toBe(false)
    expect(factsNeedRefresh(new Date('2027-07-01T12:00:00'))).toBe(true)
  })
  it('leaves out the things that were not confirmed', () => {
    const text = JSON.stringify(facts).toLowerCase()
    for (const banned of ['desmos', 'score choice', 'sat superscor', 'minutes per', 'field-test', 'strategy']) expect(text).not.toContain(banned)
  })
})

describe('study plan (T20.16)', () => {
  const plan = (days: number) => studyPlan(new Date(NOW.getTime() + days * 86_400_000).toISOString().slice(0, 10), NOW)
  it('scales with the weeks left: 4, 8 and 16 weeks', () => {
    const four = plan(28)!
    const eight = plan(56)!
    const sixteen = plan(112)!
    expect([four.weeksLeft, four.fullTests, four.weeks.length]).toEqual([4, 1, 4])
    expect([eight.weeksLeft, eight.fullTests, eight.weeks.length]).toEqual([8, 2, 8])
    expect([sixteen.weeksLeft, sixteen.fullTests, sixteen.weeks.length]).toEqual([16, 4, 16])
    for (const p of [four, eight, sixteen]) {
      expect(p.weeks.filter((w) => w.kind === 'full-test')).toHaveLength(p.fullTests)
      expect(p.weeks[p.weeks.length - 1].kind).toBe('final')
    }
  })
  it('gives nothing for a date that is today or past, and a short plan for a few days', () => {
    expect(plan(0)).toBeUndefined()
    expect(plan(-3)).toBeUndefined()
    expect(studyPlan('not a date', NOW)).toBeUndefined()
    expect(plan(3)!.weeks).toHaveLength(1)
  })
  it('moves with the date and promises nothing about score gains', () => {
    expect(plan(56)!.weeks.length).not.toBe(plan(28)!.weeks.length)
    expect(JSON.stringify(plan(56)).toLowerCase()).not.toMatch(/points|guarantee|improve your score/)
  })
})

describe('what to improve next (T20.16)', () => {
  const base: TipInput = {
    profile: {},
    courses: { total: 0, taken: 0, planned: 0, advancedTaken: 0, apTaken: 0, apPlanned: 0, apScores: [] },
    activities: { total: 0, tier1or2: 0, byTier: { 1: 0, 2: 0, 3: 0, 4: 0 } },
    savedColleges: 0,
    grade: 11,
    now: NOW,
  }
  it('is never more than three, and comes only from the code list', () => {
    const all = improveCandidates(base)
    expect(all.length).toBeGreaterThan(MAX_TIPS)
    const top = improveNext(base)
    expect(top).toHaveLength(MAX_TIPS)
    for (const t of top) expect(all.map((a) => a.id)).toContain(t.id)
  })
  it('does not push a test on a 9th grader, and mentions the next confirmed date', () => {
    expect(improveCandidates({ ...base, grade: 9 }).map((t) => t.id)).not.toContain('tests')
    expect(improveCandidates(base).find((t) => t.id === 'tests')?.why).toContain('2027')
  })
  it('has nothing to say when everything is in place', () => {
    const full: TipInput = {
      ...base,
      profile: { gradYear: 2028, gpaUnweighted: 3.9, sat: { total: 1400 } },
      courses: { total: 8, taken: 6, planned: 2, advancedTaken: 4, apTaken: 2, apPlanned: 1, apScores: [4, 5] },
      activities: { total: 3, tier1or2: 1, byTier: { 1: 1, 2: 0, 3: 1, 4: 1 } },
      savedColleges: 5,
    }
    expect(improveCandidates(full)).toEqual([])
  })
})

describe('timeline and AP planning', () => {
  it('has advice for grades 9 to 12 and states no dates or deadlines of its own', () => {
    expect(isTimelineGrade(11)).toBe(true)
    expect(isTimelineGrade(8)).toBe(false)
    for (const items of Object.values(TIMELINE)) {
      expect(items.length).toBeGreaterThan(0)
      for (const i of items) expect(`${i.when} ${i.text}`).not.toMatch(/\b(20\d\d|january|february|march|april|may \d|june \d|september \d|october \d|november \d|december \d)\b/i)
    }
  })
  it('maps majors to APs, marks the ones already on the list, and falls back when undecided', () => {
    const courses = [{ id: '1', name: 'AP Biology', gradeYear: 11, level: 'ap', planned: false }] as Course[]
    const [bio] = apSuggestions(['Biology'], courses)
    expect(bio.aps.find((a) => a.name === 'AP Biology')?.onYourList).toBe(true)
    expect(bio.aps.find((a) => a.name === 'AP Chemistry')?.onYourList).toBe(false)
    expect(apSuggestions(['Undecided'], []).map((s) => s.aps.map((a) => a.name))).toEqual([GENERAL_APS])
    expect(apSuggestions([], [])[0].major).toBe('')
  })
})
