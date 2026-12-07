import { describe, expect, it } from 'vitest'
import { estimateChance, gpaFactor, testFactor, ukFit, aLevelPoints, percentLabel, type StudentNumbers, type Estimate } from '../../src/lib/chances'
import type { UsCollege } from '../../src/lib/scorecard'
import type { UsGpaRecord } from '../../src/lib/colleges'

const school = (over: Partial<UsCollege> = {}): UsCollege =>
  ({ id: 'us-1', name: 'Test U', city: 'X', state: 'XX', admissionRate: 0.5, ...over }) as UsCollege

const gpaRecord = (over: Partial<UsGpaRecord> = {}): UsGpaRecord =>
  ({ id: 'us-1', averageGpa: 3.5, averageGpaScale: 4, weighting: 'not-stated', source: { documentYear: '2024-25' }, ...over }) as UsGpaRecord

const blank: StudentNumbers = { coursesEntered: 0, advancedCourses: 0, achievements: 0, strongActivities: 0 }
const range = (e: Estimate) => {
  if (e.kind !== 'estimate') throw new Error('expected an estimate')
  return e
}

describe('chance formula (T20.11), hand-worked examples', () => {
  it('1: no student numbers at all gives the wide range and no tier', () => {
    const e = range(estimateChance(blank, school(), undefined))
    // odds 1, k 2.2: 1/2.2 -> 31.25% down to 30, 2.2 -> 68.75% up to 70
    expect([e.low, e.high]).toEqual([30, 70])
    expect(e.tier).toBeUndefined()
  })
  it('2: SAT sections at position 0.5 and 1 average to 0.75, factor 1.2, tests only', () => {
    const s = { ...blank, satReadingWriting: 600, satMath: 700 }
    const c = school({ satReadingWriting: { p25: 550, p75: 650 }, satMath: { p25: 600, p75: 700 } })
    const e = range(estimateChance(s, c, undefined))
    // odds 1.2, k 1.9: 0.632 -> 38.7% down to 35; 2.28 -> 69.5% up to 70
    expect([e.low, e.high]).toEqual([35, 70])
    expect(e.tier).toBe('target')
  })
  it('3: a school admitting 10% is always Reach', () => {
    const s = { ...blank, satMath: 800, satReadingWriting: 800 }
    const c = school({ admissionRate: 0.1, satMath: { p25: 700, p75: 780 }, satReadingWriting: { p25: 700, p75: 780 } })
    expect(range(estimateChance(s, c, undefined)).tier).toBe('reach')
  })
  it('4: below the 25th percentile weakens a high admission rate (0.8 -> odds 1.6)', () => {
    const s = { ...blank, actComposite: 18 }
    const c = school({ admissionRate: 0.8, actComposite: { p25: 22, p75: 28 } })
    const e = range(estimateChance(s, c, undefined))
    expect([e.low, e.high]).toEqual([45, 80])
    expect(e.tier).toBe('target')
  })
  it('5: a strong GPA and tests at a 70% school give Safety', () => {
    const s: StudentNumbers = { ...blank, actComposite: 34, gpaScale: '4.0', gpaUnweighted: 3.9 }
    const c = school({ admissionRate: 0.7, actComposite: { p25: 22, p75: 28 } })
    const e = range(estimateChance(s, c, gpaRecord({ averageGpa: 3.4, weighting: 'weighted' })))
    // weighted school and no weighted GPA entered: GPA left out, named
    expect(e.notUsed.join(' ')).toMatch(/weighted/)
    expect(e.tier).toBe('safety')
  })
})

describe('chance formula properties', () => {
  const c = school({ admissionRate: 0.4, satMath: { p25: 600, p75: 700 }, satReadingWriting: { p25: 600, p75: 700 } })
  it('is monotonic: a higher score never lowers the chance', () => {
    let last = -1
    for (let score = 400; score <= 800; score += 20) {
      const e = range(estimateChance({ ...blank, satMath: score, satReadingWriting: score }, c, undefined))
      expect(e.middle).toBeGreaterThanOrEqual(last)
      last = e.middle
    }
  })
  it('keeps the middle inside the range, in multiples of 5, with no decimals', () => {
    for (const rate of [0.03, 0.12, 0.3, 0.55, 0.8, 0.97]) {
      for (const score of [450, 600, 700, 790]) {
        const e = range(estimateChance({ ...blank, satMath: score, satReadingWriting: score }, school({ ...c, admissionRate: rate }), gpaRecord()))
        expect(e.low % 5).toBe(0)
        expect(e.high % 5).toBe(0)
        expect(e.low).toBeLessThanOrEqual(e.middle * 100)
        expect(e.high).toBeGreaterThanOrEqual(e.middle * 100)
        expect(e.label).not.toMatch(/\d\.\d/)
      }
    }
  })
  it('any school under 15% is Reach, however strong the student', () => {
    for (const rate of [0.02, 0.07, 0.149]) {
      const e = range(estimateChance({ ...blank, satMath: 800, satReadingWriting: 800 }, school({ admissionRate: rate, satMath: { p25: 500, p75: 600 }, satReadingWriting: { p25: 500, p75: 600 } }), undefined))
      expect(e.tier).toBe('reach')
    }
  })
  it('never reads a missing value as zero: missing tests leave the factor at 1 and are named', () => {
    const e = range(estimateChance({ ...blank, gpaScale: '4.0', gpaUnweighted: 3.5 }, school(), undefined))
    expect(e.notUsed.join(' ')).toMatch(/Tests not used/)
    expect(e.notUsed.join(' ')).toMatch(/GPA not used/)
    expect(e.used.map((u) => u.key)).toEqual(['admissionRate'])
  })
  it('says there is nothing to estimate when the school has no admission rate', () => {
    expect(estimateChance(blank, school({ admissionRate: undefined }), undefined).kind).toBe('none')
  })
  it('is deterministic', () => {
    const s = { ...blank, satMath: 650, satReadingWriting: 640 }
    expect(estimateChance(s, c, gpaRecord())).toEqual(estimateChance(s, c, gpaRecord()))
  })
  it('uses courses and activities only below a 40% admission rate', () => {
    const s = { ...blank, satMath: 650, satReadingWriting: 650, coursesEntered: 6, advancedCourses: 5, achievements: 2, strongActivities: 1 }
    const open = range(estimateChance(s, school({ ...c, admissionRate: 0.6 }), undefined))
    const selective = range(estimateChance(s, school({ ...c, admissionRate: 0.2 }), undefined))
    expect(open.used.map((u) => u.key)).not.toContain('rigor')
    expect(selective.used.map((u) => u.key)).toEqual(expect.arrayContaining(['rigor', 'activities']))
  })
  it('lists where each number came from', () => {
    const s = { ...blank, satMath: 650, satReadingWriting: 650, gpaScale: '4.0' as const, gpaUnweighted: 3.6 }
    const e = range(estimateChance(s, c, gpaRecord()))
    expect(e.used.find((u) => u.key === 'admissionRate')?.source).toBe('scorecard')
    expect(e.used.find((u) => u.key === 'gpa')?.source).toBe('commonDataSet')
  })
  it('factor edges', () => {
    expect(testFactor(-0.01)).toBe(0.4)
    expect(testFactor(0)).toBe(0.8)
    expect(testFactor(0.5)).toBe(1.2)
    expect(testFactor(1)).toBe(1.6)
    expect(gpaFactor(3.6, 3.5)).toBe(1.3)
    expect(gpaFactor(3.45, 3.5)).toBe(1)
    expect(gpaFactor(3.3, 3.5)).toBe(0.7)
    expect(gpaFactor(3.0, 3.5)).toBe(0.4)
  })
  it('labels', () => {
    expect(percentLabel(0, 5)).toBe('under 5%')
    expect(percentLabel(95, 100)).toBe('over 95%')
    expect(percentLabel(10, 20)).toBe('about 10 to 20%')
  })
})

describe('possibly-weighted GPA (T20.11b)', () => {
  const s: StudentNumbers = { ...blank, satMath: 650, satReadingWriting: 650, gpaScale: '4.0', gpaUnweighted: 4.0 }
  const c = school({ admissionRate: 0.5, satMath: { p25: 600, p75: 700 }, satReadingWriting: { p25: 600, p75: 700 } })
  it('pulls the GPA factor halfway to 1 and widens the range compared with a clear GPA', () => {
    const maybe = range(estimateChance(s, c, gpaRecord({ weighting: 'not-stated', averageGpa: 3.5 })))
    const clear = range(estimateChance({ ...s, gpaWeighted: 4.0 }, c, gpaRecord({ weighting: 'weighted', averageGpa: 3.5 })))
    expect(maybe.used.find((u) => u.key === 'gpa')?.factor).toBeCloseTo(1.15)
    expect(clear.used.find((u) => u.key === 'gpa')?.factor).toBe(1.3)
    expect(maybe.spread).toBeGreaterThan(clear.spread)
    expect(maybe.high - maybe.low).toBeGreaterThanOrEqual(clear.high - clear.low)
    expect(maybe.notes.join(' ')).toMatch(/may be weighted/)
  })
  it('a school with no GPA data gets a wider range than one with it, and says so', () => {
    const withGpa = range(estimateChance(s, c, gpaRecord()))
    const without = range(estimateChance(s, c, undefined))
    expect(without.spread).toBeGreaterThan(withGpa.spread)
    expect(without.notes.join(' ')).toMatch(/GPA data isn't available/)
  })
  it('does not compare an unweighted GPA directly with a weighted school average', () => {
    const e = range(estimateChance(s, c, gpaRecord({ weighting: 'weighted', averageGpa: 4.2 })))
    expect(e.used.map((u) => u.key)).not.toContain('gpa')
  })
})

describe('UK comparison (no percentage)', () => {
  const offer = { aLevelLow: 'AAB', aLevelHigh: 'AAA', ibLow: 34, ibHigh: 36, variesByCourse: false }
  it('reads grades', () => {
    expect(aLevelPoints('A*AA')).toEqual([6, 5, 5])
    expect(aLevelPoints('nonsense')).toBeUndefined()
  })
  it('meets, close, below', () => {
    expect(ukFit({ predictedALevels: 'A*AA' }, offer)).toBe('meets')
    expect(ukFit({ predictedALevels: 'AAB' }, offer)).toBe('close')
    expect(ukFit({ predictedALevels: 'CCC' }, offer)).toBe('below')
    expect(ukFit({ predictedIb: 37 }, offer)).toBe('meets')
    expect(ukFit({}, offer)).toBeUndefined()
  })
})
