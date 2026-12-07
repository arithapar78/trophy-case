// Phase 20, Feature 40: the chance estimate. Plain arithmetic, nothing hidden.
//
// THIS IS A HAND-BUILT ESTIMATE. The numbers in FORMULA below are my judgment,
// not research, and have not been checked against real admissions results.
// The app says so wherever it shows a range. Nothing here is a prediction.
//
// The method: start from the school's overall admission rate, written as odds
// (rate / (1 - rate)), multiply the odds by a small factor for each thing we
// can compare (test scores, GPA, and for selective schools courses and
// activities), turn back into a chance, and show it as a RANGE: a low and a
// high rounded outward to the nearest 5%. A missing number is never read as
// zero: it is left out and named, and the range gets wider.

import type { UsCollege } from './scorecard'
import type { GpaScale, HelperProfile } from './helperTypes'
import type { UsGpaRecord } from './colleges'

// Every judgment number, in one place.
export const FORMULA = {
  // Test position p = (score - 25th percentile) / (75th - 25th) of the school's
  // enrolled students. Factor on the odds by where p falls.
  testFactors: { below: 0.4, lowerHalf: 0.8, upperHalf: 1.2, aboveTop: 1.6 },
  // Student GPA minus the school's average, in grade points.
  gpaFactors: { above: 1.3, near: 1, slightlyBelow: 0.7, farBelow: 0.4 },
  gpaAboveBy: 0.1, // at least this far above: "above"
  gpaNearWithin: 0.1, // closer than this either way: "near"
  gpaFarBelowBy: 0.3, // further below than this: "far below"
  // A school whose GPA might be weighted is not compared directly with an
  // unweighted GPA: its factor moves this share of the way towards 1.
  possiblyWeightedPull: 0.5,
  // Only schools admitting under this share read applications as a whole.
  holisticBelowRate: 0.4,
  rigorFactors: { none: 0.85, someOneToThree: 1, fourOrMore: 1.1 },
  activityFactors: { strong: 1.15, none: 0.9 },
  // How wide the range is: it runs from odds / k to odds * k.
  spread: { testsAndComparableGpa: 1.4, testsAndPossiblyWeightedGpa: 1.7, testsOnly: 1.9, gpaOnly: 1.9, possiblyWeightedGpaOnly: 2.2, neither: 2.2 },
  // Tiers.
  alwaysReachBelowRate: 0.15,
  reachBelow: 0.25,
  safetyAbove: 0.65,
  // Rates are kept away from 0 and 1 so the odds stay finite.
  minRate: 0.005,
  maxRate: 0.995,
  roundTo: 5, // percent
} as const

export type Tier = 'reach' | 'target' | 'safety'

// The numbers about the student that the formula can use.
export interface StudentNumbers {
  satReadingWriting?: number
  satMath?: number
  actComposite?: number
  gpaScale?: GpaScale
  gpaUnweighted?: number
  gpaWeighted?: number
  coursesEntered: number
  advancedCourses: number // AP, IB, dual enrollment or A-level, taken or planned
  achievements: number
  strongActivities: number // tier 1 or 2
}

export interface CourseSummary {
  level: string
}

export function studentNumbers(
  profile: HelperProfile,
  courses: readonly CourseSummary[],
  activities: { total: number; tier1or2: number },
): StudentNumbers {
  const advanced = new Set(['ap', 'ib-hl', 'ib-sl', 'dual-enrollment', 'a-level'])
  return {
    satReadingWriting: profile.sat?.readingWriting,
    satMath: profile.sat?.math,
    actComposite: profile.act?.composite,
    gpaScale: profile.gpaScale,
    gpaUnweighted: profile.gpaUnweighted,
    gpaWeighted: profile.gpaWeighted,
    coursesEntered: courses.length,
    advancedCourses: courses.filter((c) => advanced.has(c.level)).length,
    achievements: activities.total,
    strongActivities: activities.tier1or2,
  }
}

// Has the student entered any test score or GPA at all? Without one there is
// nothing to estimate from, so no tier is given.
export function hasStudentNumbers(s: StudentNumbers): boolean {
  return (
    s.satReadingWriting !== undefined ||
    s.satMath !== undefined ||
    s.actComposite !== undefined ||
    s.gpaUnweighted !== undefined ||
    s.gpaWeighted !== undefined
  )
}

// One thing the estimate used, in words, with where the school's number came from.
export interface UsedInput {
  key: 'admissionRate' | 'sat' | 'act' | 'gpa' | 'rigor' | 'activities'
  text: string
  source: 'scorecard' | 'commonDataSet' | 'you'
  factor?: number
}

export type Estimate =
  | { kind: 'none'; reason: string }
  | {
      kind: 'estimate'
      low: number // percent, a multiple of 5
      high: number
      label: string // "about 10 to 20%"
      middle: number // 0 to 1, the centre before rounding
      tier?: Tier // missing when the student has no test score or GPA
      used: UsedInput[]
      notUsed: string[]
      notes: string[] // plain-English cautions about this school's estimate
      spread: number // the k that was used
      testPosition?: number
    }

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

// Where a score sits in the school's middle half. 0 is the 25th percentile, 1 the 75th.
export function position(score: number, p25: number, p75: number): number | undefined {
  if (!(p75 > p25)) return undefined
  return (score - p25) / (p75 - p25)
}

export function testFactor(p: number): number {
  const f = FORMULA.testFactors
  if (p < 0) return f.below
  if (p < 0.5) return f.lowerHalf
  if (p < 1) return f.upperHalf
  return f.aboveTop
}

export function gpaFactor(student: number, school: number): number {
  const f = FORMULA.gpaFactors
  const d = Math.round((student - school) * 1000) / 1000 // no float dust at the edges
  if (d >= FORMULA.gpaAboveBy) return f.above
  if (d > -FORMULA.gpaNearWithin) return f.near
  if (d >= -FORMULA.gpaFarBelowBy) return f.slightlyBelow
  return f.farBelow
}

function pullToOne(factor: number): number {
  return 1 + (factor - 1) * FORMULA.possiblyWeightedPull
}

// Test position: SAT is compared section by section (never a total built from
// sections) and averaged; ACT by its composite. The better of the two counts.
function testPosition(student: StudentNumbers, school: UsCollege): { p: number; text: string } | undefined {
  const parts: number[] = []
  const words: string[] = []
  if (student.satReadingWriting !== undefined && school.satReadingWriting) {
    const p = position(student.satReadingWriting, school.satReadingWriting.p25, school.satReadingWriting.p75)
    if (p !== undefined) {
      parts.push(p)
      words.push(`Reading and Writing ${student.satReadingWriting} (their middle half: ${school.satReadingWriting.p25} to ${school.satReadingWriting.p75})`)
    }
  }
  if (student.satMath !== undefined && school.satMath) {
    const p = position(student.satMath, school.satMath.p25, school.satMath.p75)
    if (p !== undefined) {
      parts.push(p)
      words.push(`Math ${student.satMath} (their middle half: ${school.satMath.p25} to ${school.satMath.p75})`)
    }
  }
  const sat = parts.length > 0 ? { p: parts.reduce((a, b) => a + b, 0) / parts.length, text: `Your SAT ${words.join('; ')}` } : undefined

  let act: { p: number; text: string } | undefined
  if (student.actComposite !== undefined && school.actComposite) {
    const p = position(student.actComposite, school.actComposite.p25, school.actComposite.p75)
    if (p !== undefined) act = { p, text: `Your ACT ${student.actComposite} (their middle half: ${school.actComposite.p25} to ${school.actComposite.p75})` }
  }
  if (sat && act) return sat.p >= act.p ? sat : act
  return sat ?? act
}

export function percentLabel(low: number, high: number): string {
  if (high <= FORMULA.roundTo) return 'under 5%'
  if (low >= 100 - FORMULA.roundTo) return 'over 95%'
  if (low === 0) return `under ${high}%`
  if (high === 100) return `over ${low}%`
  return `about ${low} to ${high}%`
}

// Rounds a share (0 to 1) to a percent multiple of 5, outward: floor for the
// low end, ceiling for the high end.
function outward(share: number, direction: 'down' | 'up'): number {
  const step = FORMULA.roundTo
  const units = (share * 100) / step
  const rounded = direction === 'down' ? Math.floor(units + 1e-9) : Math.ceil(units - 1e-9)
  return clamp(rounded * step, 0, 100)
}

export function estimateChance(student: StudentNumbers, school: UsCollege, gpa: UsGpaRecord | undefined): Estimate {
  if (school.admissionRate === undefined) {
    return { kind: 'none', reason: "This school doesn't publish an admission rate, so there is nothing to estimate from." }
  }

  const rate = clamp(school.admissionRate, FORMULA.minRate, FORMULA.maxRate)
  const used: UsedInput[] = [
    { key: 'admissionRate', text: `Overall admission rate ${Math.round(school.admissionRate * 1000) / 10}%`, source: 'scorecard' },
  ]
  const notUsed: string[] = []
  const notes: string[] = []
  let factor = 1

  // --- Tests ---
  const test = testPosition(student, school)
  const hasAnyScore = student.satReadingWriting !== undefined || student.satMath !== undefined || student.actComposite !== undefined
  if (test) {
    const f = testFactor(test.p)
    factor *= f
    used.push({ key: student.actComposite !== undefined && !test.text.startsWith('Your SAT') ? 'act' : 'sat', text: test.text, source: 'scorecard', factor: f })
  } else if (!hasAnyScore) {
    notUsed.push('Tests not used: you have not added a SAT or ACT score.')
  } else {
    notUsed.push("Tests not used: this school doesn't publish score ranges that match the scores you added.")
  }

  // --- GPA ---
  let gpaKind: 'none' | 'comparable' | 'possiblyWeighted' = 'none'
  if (!gpa || gpa.averageGpa === undefined) {
    notUsed.push("GPA not used: we don't have this school's average GPA.")
    notes.push("GPA data isn't available for this school, so the range is wider.")
  } else if (gpa.weighting === 'weighted') {
    const mine = student.gpaWeighted
    if (mine !== undefined && (student.gpaScale === '4.0' || student.gpaScale === '5.0')) {
      const f = gpaFactor(mine, gpa.averageGpa)
      factor *= f
      gpaKind = 'comparable'
      used.push({ key: 'gpa', text: `Your weighted GPA ${mine} against their average ${gpa.averageGpa} (weighted, from their ${gpa.source.documentYear} Common Data Set)`, source: 'commonDataSet', factor: f })
    } else {
      notUsed.push(`GPA not used: this school's average (${gpa.averageGpa}) is weighted, and you have not added a weighted GPA.`)
      notes.push("This school's GPA is weighted, so it can't be compared with an unweighted one.")
    }
  } else if (student.gpaScale === '4.0' && student.gpaUnweighted !== undefined) {
    const f = pullToOne(gpaFactor(student.gpaUnweighted, gpa.averageGpa))
    factor *= f
    gpaKind = 'possiblyWeighted'
    used.push({ key: 'gpa', text: `Your GPA ${student.gpaUnweighted} against their average ${gpa.averageGpa} (their ${gpa.source.documentYear} Common Data Set)`, source: 'commonDataSet', factor: f })
    notes.push("This school's GPA may be weighted, so the comparison is rough.")
  } else {
    notUsed.push('GPA not used: it is only compared when your GPA is on the 4.0 scale.')
  }
  if (gpa && gpa.source.documentYear < '2024-25') notes.push(`Their GPA figure is from ${gpa.source.documentYear}, older than the rest.`)

  // --- Courses and activities, only where the school reads applications as a whole ---
  if (school.admissionRate < FORMULA.holisticBelowRate) {
    if (student.coursesEntered > 0) {
      const f = student.advancedCourses === 0 ? FORMULA.rigorFactors.none : student.advancedCourses >= 4 ? FORMULA.rigorFactors.fourOrMore : FORMULA.rigorFactors.someOneToThree
      factor *= f
      used.push({ key: 'rigor', text: `${student.advancedCourses} advanced course${student.advancedCourses === 1 ? '' : 's'} (small effect, a judgment)`, source: 'you', factor: f })
    }
    if (student.achievements > 0) {
      const f = student.strongActivities > 0 ? FORMULA.activityFactors.strong : FORMULA.activityFactors.none
      factor *= f
      used.push({ key: 'activities', text: `${student.strongActivities} activit${student.strongActivities === 1 ? 'y' : 'ies'} at state, national or international level (small effect, a judgment)`, source: 'you', factor: f })
    }
  }

  // --- Odds, range, tier ---
  const odds = (rate / (1 - rate)) * factor
  const k = rangeSpread(test !== undefined, gpaKind)
  const share = (o: number) => o / (1 + o)
  const middle = share(odds)
  const low = outward(share(odds / k), 'down')
  const high = outward(share(odds * k), 'up')

  const numbers = hasStudentNumbers(student)
  let tier: Tier | undefined
  if (numbers) {
    if (school.admissionRate < FORMULA.alwaysReachBelowRate || middle < FORMULA.reachBelow) tier = 'reach'
    else if (middle > FORMULA.safetyAbove) tier = test !== undefined && test.p < 0 ? 'target' : 'safety'
    else tier = 'target'
  }
  if (school.admissionRate < FORMULA.alwaysReachBelowRate) notes.push('Schools that admit under 15% are always Reach.')

  return { kind: 'estimate', low, high, label: percentLabel(low, high), middle, tier, used, notUsed, notes, spread: k, testPosition: test?.p }
}

function rangeSpread(testsUsed: boolean, gpa: 'none' | 'comparable' | 'possiblyWeighted'): number {
  const s = FORMULA.spread
  if (testsUsed && gpa === 'comparable') return s.testsAndComparableGpa
  if (testsUsed && gpa === 'possiblyWeighted') return s.testsAndPossiblyWeightedGpa
  if (testsUsed) return s.testsOnly
  if (gpa === 'comparable') return s.gpaOnly
  if (gpa === 'possiblyWeighted') return s.possiblyWeightedGpaOnly
  return s.neither
}

// ---- UK: no percentage. A plain comparison with the typical offer. ----

const A_LEVEL_POINTS: Record<string, number> = { 'A*': 6, A: 5, B: 4, C: 3, D: 2, E: 1 }

// "A*AA" or "ABB" as a list of points, highest first; nothing if it does not read.
export function aLevelPoints(grades: string | undefined): number[] | undefined {
  if (!grades) return undefined
  const parts = grades.toUpperCase().match(/A\*|[A-E]/g)
  if (!parts || parts.join('') !== grades.toUpperCase()) return undefined
  return parts.map((g) => A_LEVEL_POINTS[g]).sort((a, b) => b - a)
}

export type OfferFit = 'meets' | 'close' | 'below'

function sum(points: number[]): number {
  return points.reduce((a, b) => a + b, 0)
}

// Compares predicted A-levels (or IB points) with the school's typical offer.
// "meets" reaches the top of the stated range; "close" reaches its bottom or
// is within one grade; anything lower is "below". No percentage is ever given.
export function ukFit(
  student: { predictedALevels?: string; predictedIb?: number },
  school: { aLevelLow?: string; aLevelHigh?: string; ibLow?: number; ibHigh?: number; variesByCourse: boolean },
): OfferFit | undefined {
  const mine = aLevelPoints(student.predictedALevels)
  const low = aLevelPoints(school.aLevelLow)
  const high = aLevelPoints(school.aLevelHigh) ?? low
  if (mine && low && high) {
    const m = sum(mine)
    if (m >= sum(high)) return 'meets'
    if (m >= sum(low) || m >= sum(high) - 1) return 'close'
    return 'below'
  }
  if (student.predictedIb !== undefined && school.ibLow !== undefined) {
    const high2 = school.ibHigh ?? school.ibLow
    if (student.predictedIb >= high2) return 'meets'
    if (student.predictedIb >= school.ibLow || student.predictedIb >= high2 - 1) return 'close'
    return 'below'
  }
  return undefined
}
