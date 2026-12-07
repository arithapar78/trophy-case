// Phase 20, Feature 40.9 and 40.11: choosing and finding schools. Plain code,
// no AI. The suggested list is picked by the formula in chances.ts; the
// browser is a search box and a few filters over the same data.

import { estimateChance, hasStudentNumbers, type Estimate, type StudentNumbers, type Tier } from './chances'
import { settingLabel, type CollegeData, type UkRecord, type UsCollege, type UsGpaRecord, type WorldLink } from './colleges'
import type { HelperProfile, SettingChoice, SizeChoice } from './helperTypes'

export type EstimateOf = Extract<Estimate, { kind: 'estimate' }>

export interface RatedCollege {
  college: UsCollege
  gpa?: UsGpaRecord
  estimate: Estimate
}

// "Small" and the rest, as numbers of students.
export const SIZE_BANDS = { smallBelow: 2000, largeAbove: 10000 } as const

export function sizeBand(size: number | undefined): Exclude<SizeChoice, 'any'> | undefined {
  if (size === undefined || size <= 0) return undefined
  if (size < SIZE_BANDS.smallBelow) return 'small'
  if (size > SIZE_BANDS.largeAbove) return 'large'
  return 'medium'
}

export function gpaById(data: CollegeData): Map<string, UsGpaRecord> {
  return new Map(data.usGpa.map((g) => [g.id, g]))
}

export function rate(student: StudentNumbers, college: UsCollege, gpa: UsGpaRecord | undefined): RatedCollege {
  return { college, gpa, estimate: estimateChance(student, college, gpa) }
}

// Does this school fit the student's stated size, setting and budget? A
// preference left empty (or "no preference") never rules a school out, and a
// school with no value for it is kept rather than dropped.
export function fitsPreferences(college: UsCollege, profile: HelperProfile): boolean {
  const size = profile.sizePreference
  if (size && size !== 'any') {
    const band = sizeBand(college.size)
    if (band && band !== size) return false
  }
  const setting = profile.settingPreference as SettingChoice | undefined
  if (setting && setting !== 'any') {
    const found = settingLabel(college.locale)?.toLowerCase()
    if (found && found !== setting) return false
  }
  if (profile.yearlyBudgetUsd !== undefined && college.netPrice !== undefined && college.netPrice > profile.yearlyBudgetUsd) return false
  return true
}

const PER_TIER: Record<Tier, number> = { reach: 3, target: 4, safety: 3 }

// A short list across all three tiers. Within a tier, schools the estimate
// could use more numbers for come first, then those that graduate more students.
export function suggestList(data: CollegeData, student: StudentNumbers, profile: HelperProfile): Record<Tier, RatedCollege[]> {
  const out: Record<Tier, RatedCollege[]> = { reach: [], target: [], safety: [] }
  if (!hasStudentNumbers(student)) return out
  const gpa = gpaById(data)
  const rated = data.us
    .filter((c) => fitsPreferences(c, profile))
    .map((c) => rate(student, c, gpa.get(c.id)))
    .filter((r): r is RatedCollege & { estimate: EstimateOf } => r.estimate.kind === 'estimate' && r.estimate.tier !== undefined)
  for (const tier of ['reach', 'target', 'safety'] as const) {
    out[tier] = rated
      .filter((r) => r.estimate.tier === tier)
      .sort((a, b) => b.estimate.used.length - a.estimate.used.length || (b.college.graduationRate ?? 0) - (a.college.graduationRate ?? 0) || a.college.name.localeCompare(b.college.name))
      .slice(0, PER_TIER[tier])
  }
  return out
}

export interface BrowseFilters {
  query: string
  state: string // two letters, or '' for any
  size: SizeChoice | ''
  control: UsCollege['control'] | ''
}

export const BROWSE_LIMIT = 30

// Case-insensitive search by name, city or state, then the filters. Capped, so
// a short search on a phone never builds a list of two thousand cards.
export function searchColleges(colleges: readonly UsCollege[], f: BrowseFilters): UsCollege[] {
  const q = f.query.trim().toLowerCase()
  const found: UsCollege[] = []
  for (const c of colleges) {
    if (q && !`${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q)) continue
    if (f.state && c.state !== f.state) continue
    if (f.size && f.size !== 'any' && sizeBand(c.size) !== f.size) continue
    if (f.control && c.control !== f.control) continue
    found.push(c)
    if (found.length >= BROWSE_LIMIT) break
  }
  return found
}

// Which countries the student wants. Nothing chosen means the US, where the
// numbers are.
export function wantedCountries(profile: HelperProfile): string[] {
  return profile.preferredCountries && profile.preferredCountries.length > 0 ? profile.preferredCountries : ['United States']
}

export function ukSchools(data: CollegeData): UkRecord[] {
  return data.uk
}

export function worldLinksFor(data: CollegeData, countries: readonly string[]): WorldLink[] {
  return data.worldLinks.filter((w) => countries.includes(w.country))
}

// A figure from before the previous school year is flagged as older.
export function isOlderThan(checkedOn: string, now: Date, months: number): boolean {
  const checked = new Date(`${checkedOn}T00:00:00Z`)
  if (Number.isNaN(checked.getTime())) return false
  const cutoff = new Date(now)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months)
  return checked < cutoff
}
