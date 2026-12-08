// Phase 20, Feature 41.4: a study plan for a chosen test date. It is worked
// out only from the number of weeks left, by simple arithmetic. It says
// nothing about how much a score might go up.

import { todayISO } from './dates'

export type WeekKind = 'full-test' | 'practice' | 'final'

export interface StudyWeek {
  week: number // 1 is the first week from today
  kind: WeekKind
  text: string
}

export interface StudyPlan {
  daysLeft: number
  weeksLeft: number // whole weeks, rounded down
  fullTests: number
  weeks: StudyWeek[]
}

export const MAX_FULL_TESTS = 4
const DAY_MS = 86_400_000

const WEEK_TEXT: Record<WeekKind, string> = {
  'full-test': 'Take one full practice test in one sitting, then spend the rest of the week going over every question you missed.',
  practice: 'Three study sessions: two practice sections, and one session going over your mistakes.',
  final: 'Light review only. Check your test-day details, get your things ready the night before, and rest.',
}

function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(`${toISO}T00:00:00Z`) - Date.parse(`${fromISO}T00:00:00Z`)) / DAY_MS)
}

// undefined when the date is today, in the past, or not a date.
export function studyPlan(testDateISO: string, now: Date = new Date()): StudyPlan | undefined {
  const daysLeft = daysBetween(todayISO(now), testDateISO)
  if (!Number.isFinite(daysLeft) || daysLeft <= 0) return undefined
  const weeksLeft = Math.floor(daysLeft / 7)
  const weekCount = Math.max(1, weeksLeft)
  const fullTests = Math.min(MAX_FULL_TESTS, Math.floor(weekCount / 3))
  // Full tests are spread evenly through the weeks, never in the last one.
  const testWeeks = new Set(Array.from({ length: fullTests }, (_, k) => Math.round(((k + 1) * weekCount) / (fullTests + 1))))
  const weeks: StudyWeek[] = Array.from({ length: weekCount }, (_, i) => {
    const week = i + 1
    const kind: WeekKind = week === weekCount ? 'final' : testWeeks.has(week) ? 'full-test' : 'practice'
    return { week, kind, text: WEEK_TEXT[kind] }
  })
  return { daysLeft, weeksLeft, fullTests, weeks }
}
