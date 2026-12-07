// Phase 20, Feature 39: keeping the High School Helper intake on the device.
// All of it lives in the phone's own database (Dexie). Nothing here is sent
// anywhere; only the AI features, when the student taps them, send a few of
// these numbers, and that is decided in the AI code, not here.

import { liveQuery } from 'dexie'
import { db } from './db'
import { validateHelperProfile, type HelperErrors } from './validation'
import type { HelperProfile } from './helperTypes'

// A school year runs August to July. A student in 11th grade in December 2026
// graduates in 2028, and moves up to 12th on 1 August 2027.
// Returns nothing (never a guess) for a year already past or more than six
// years away.
export function gradeFromGradYear(gradYear: number | undefined, now: Date = new Date()): number | undefined {
  if (gradYear === undefined || !Number.isInteger(gradYear)) return undefined
  const schoolYearEnds = now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear() // getMonth: 7 is August
  const yearsToGo = gradYear - schoolYearEnds
  if (yearsToGo < 0 || yearsToGo > 6) return undefined
  return 12 - yearsToGo
}

// "11th grade", for the screen. Grades below 9 are middle school.
export function gradeLabel(grade: number | undefined): string {
  if (grade === undefined) return ''
  // 11, 12 and 13 take "th" even though they end in 1, 2 and 3.
  const teen = grade >= 11 && grade <= 13
  const suffix = teen ? 'th' : grade % 10 === 1 ? 'st' : grade % 10 === 2 ? 'nd' : grade % 10 === 3 ? 'rd' : 'th'
  return `${grade}${suffix} grade`
}

const KEY = 'helperProfile'

// What is saved, checked again on the way out, so a damaged row can never
// put a bad value on screen.
export async function getHelperProfile(): Promise<HelperProfile> {
  const row = await db.settings.get(KEY)
  return validateHelperProfile(row?.value).value
}

// Saves only if every answer passes. A bad answer saves nothing and comes
// back as a message for the screen.
export async function saveHelperProfile(
  profile: unknown,
  now: number = Date.now(),
): Promise<{ ok: true; value: HelperProfile } | { ok: false; errors: HelperErrors }> {
  const result = validateHelperProfile(profile)
  if (!result.ok) return { ok: false, errors: result.errors }
  const value = { ...result.value, updatedAt: now }
  await db.settings.put({ key: KEY, value })
  return { ok: true, value }
}

// Merge a few answers into what is already saved (one screen at a time).
export async function updateHelperProfile(
  changes: Partial<HelperProfile>,
  now: number = Date.now(),
): Promise<{ ok: true; value: HelperProfile } | { ok: false; errors: HelperErrors }> {
  const current = await getHelperProfile()
  return saveHelperProfile({ ...current, ...changes }, now)
}

// Calls back now and again whenever the saved answers change from anywhere
// (a new answer, a restore, Delete everything), so no screen shows stale ones.
export function watchHelperProfile(onChange: (profile: HelperProfile) => void): () => void {
  const subscription = liveQuery(() => getHelperProfile()).subscribe({ next: onChange, error: () => undefined })
  return () => subscription.unsubscribe()
}
