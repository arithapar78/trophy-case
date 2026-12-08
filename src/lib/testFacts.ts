// Phase 20, Feature 41.3: what we know about the SAT, ACT and AP, and only
// what was confirmed on an official page. The facts live in
// src/data/helper/test-facts.json with a source, a year and a checked date on
// every line. Things that were not confirmed are left out on purpose.

import facts from '../data/helper/test-facts.json'
import { todayISO } from './dates'

export interface FactSource {
  url: string
  year: string
  checkedOn: string
}
export interface Fact {
  text: string
  source: FactSource
}
export interface TestDate {
  date: string // YYYY-MM-DD
  deadline: string // regular registration deadline
}
export interface ApWindow {
  start: string
  end: string
}

export type TestKind = 'sat' | 'act' | 'ap'

export const TEST_NAMES: Record<TestKind, string> = { sat: 'SAT', act: 'ACT', ap: 'AP Exams' }

// The dates in the file stop being useful after this day.
export const FACTS_GOOD_UNTIL = '2027-06-30'

export function factsFor(kind: TestKind): Fact[] {
  return facts[kind].facts
}

export function datesSource(kind: TestKind): FactSource {
  return kind === 'ap' ? facts.ap.windowsSource : facts[kind].datesSource
}

// A date in the past is hidden.
export function upcomingTestDates(kind: 'sat' | 'act', now: Date = new Date()): TestDate[] {
  const today = todayISO(now)
  return facts[kind].dates.filter((d) => d.date >= today)
}

export function upcomingApWindows(now: Date = new Date()): ApWindow[] {
  const today = todayISO(now)
  return facts.ap.windows.filter((w) => w.end >= today)
}

// After 30 June 2027 the screen says the dates need a refresh.
export function factsNeedRefresh(now: Date = new Date()): boolean {
  return todayISO(now) > FACTS_GOOD_UNTIL
}

export function allFacts(): Fact[] {
  return [...factsFor('sat'), ...factsFor('act'), ...factsFor('ap')]
}
