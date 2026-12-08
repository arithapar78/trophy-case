// Phase 20, Feature 41.1: "what to improve next". Code works out the possible
// moves from the gaps in the profile; the student sees at most three, always
// with plain standard wording. Nothing here is a promise about admission.

import { formatDate } from './dates'
import { upcomingTestDates } from './testFacts'
import type { CourseCounts } from './helperCourses'
import type { ActivityCounts } from './helperActivities'
import type { HelperProfile } from './helperTypes'

export interface Tip {
  id: 'profile' | 'tests' | 'activities' | 'courses' | 'rigor' | 'list' | 'apScores'
  title: string
  why: string
}

export interface TipInput {
  profile: HelperProfile
  courses: CourseCounts
  activities: ActivityCounts
  savedColleges: number
  grade: number | undefined // 9 to 12, or undefined when unknown
  now: Date
}

export const MAX_TIPS = 3
// Fewer advanced courses than this (taken or planned) is "few".
export const FEW_ADVANCED = 4

function hasTestScore(p: HelperProfile): boolean {
  const sat = p.sat
  const act = p.act
  return (
    sat?.total !== undefined || sat?.readingWriting !== undefined || sat?.math !== undefined || act?.composite !== undefined
  )
}

// Every move that fits the student, most useful first. Never longer than the
// code's own list: the AI is not involved.
export function improveCandidates(input: TipInput): Tip[] {
  const { profile, courses, activities, grade, now } = input
  const out: Tip[] = []

  const missing = [profile.gradYear === undefined && 'your graduation year', profile.gpaUnweighted === undefined && profile.gpaWeighted === undefined && 'your GPA'].filter(
    (x): x is string => Boolean(x),
  )
  if (missing.length > 0) {
    out.push({ id: 'profile', title: `Add ${missing.join(' and ')}`, why: 'The Helper can only compare you with schools using the numbers you give it.' })
  }

  if (!hasTestScore(profile) && (grade === undefined || grade >= 10)) {
    const next = upcomingTestDates('sat', now)[0]
    const act = upcomingTestDates('act', now)[0]
    const dates = [next && `The next SAT is on ${formatDate(next.date)}`, act && `the next ACT is on ${formatDate(act.date)}`].filter(Boolean).join(', and ')
    out.push({
      id: 'tests',
      title: 'Plan your first SAT or ACT',
      why: `Many schools still look at test scores, and without one the estimate is wider.${dates ? ` ${dates}.` : ''} Check each school's own page to see whether it asks for one.`,
    })
  }

  if (activities.tier1or2 === 0) {
    out.push(
      activities.total === 0
        ? { id: 'activities', title: 'Add your activities', why: 'Save what you do as achievements and the Helper will list them here.' }
        : { id: 'activities', title: 'Work towards one activity where you lead or stand out', why: 'You have no activity at state, national or international level yet. One you care about, kept up over time, helps the most at selective schools.' },
    )
  }

  if (courses.total === 0) {
    out.push({ id: 'courses', title: 'Add your courses', why: 'Selective schools look at how hard your classes are. Add them, or read them from a transcript photo.' })
  } else if (courses.advancedTaken + courses.planned < FEW_ADVANCED && (grade === undefined || grade <= 11)) {
    out.push({ id: 'rigor', title: 'Look at adding a harder course', why: 'You have few advanced courses entered. Ask your counselor which AP, IB or honors courses your school offers, and only take what you can handle.' })
  }

  if (input.savedColleges < 3) {
    out.push({ id: 'list', title: 'Save a few schools to your list', why: 'A good list mixes Reach, Target and Safety schools.' })
  }

  if (courses.apTaken > 0 && courses.apScores.length < courses.apTaken) {
    out.push({ id: 'apScores', title: 'Add your AP scores', why: 'Scores you already have make your record clearer.' })
  }
  return out
}

export function improveNext(input: TipInput): Tip[] {
  return improveCandidates(input).slice(0, MAX_TIPS)
}
