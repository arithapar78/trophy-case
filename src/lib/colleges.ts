// Phase 20: the college database as the app sees it. The JSON files are big
// (the US one is most of a megabyte), so they are loaded only when the Helper
// opens, with import(), and never by the main app. Nothing here makes a
// network request: the data was built into the app by scripts and by hand.

import type { UsCollege } from './scorecard'

export type { UsCollege } from './scorecard'

// Where a hand-entered number came from.
export interface HandSource {
  url: string
  checkedOn: string // YYYY-MM-DD, the day a person read the page
}

// Common Data Set GPA for one US school. Empty where the school's own
// document does not say.
export interface UsGpaRecord {
  id: string // matches UsCollege.id
  averageGpa?: number
  averageGpaScale?: number
  // The Common Data Set does not say if a GPA is weighted. 'weighted' only
  // where the number is above 4.0; every other school is 'not-stated' and the
  // chance formula treats it as possibly weighted.
  weighting: 'weighted' | 'not-stated'
  note?: string
  source: HandSource & {
    documentYear: string
    item: string // "C12"
    page: number | string
    lineRead: string // the exact text the number was read from
    landingPageUrl?: string // the school's own page that lists the file
  }
}

// What a UK university itself publishes as its usual entry requirement.
export interface UkRecord {
  id: string // "uk-" plus a short name
  name: string
  country: 'England' | 'Scotland' | 'Wales' | 'Northern Ireland'
  aLevelLow?: string // e.g. "AAB"
  aLevelHigh?: string // e.g. "A*AA"
  ibLow?: number
  ibHigh?: number
  variesByCourse: boolean
  policyOnly?: boolean // a policy and a link only; no grades recorded
  note?: string
  source: HandSource & { appliesToEntry?: string }
}

// Outside the US and UK: a name and a link, nothing else. No numbers.
export interface WorldLink {
  id: string
  name: string
  country: string
  admissionsUrl: string
  checkedOn: string
}

export interface FileSource {
  name: string
  url: string
  file: string
  released: string
  builtOn: string
  note: string
}

export interface CollegeData {
  us: UsCollege[]
  usSource: FileSource
  usGpa: UsGpaRecord[]
  uk: UkRecord[]
  worldLinks: WorldLink[]
}

let cached: Promise<CollegeData> | undefined

// Loads the four files once. Each import() becomes its own chunk, fetched
// only when this is first called.
export function loadColleges(): Promise<CollegeData> {
  cached ??= Promise.all([
    import('../data/colleges/us.json'),
    import('../data/colleges/us-gpa.json'),
    import('../data/colleges/uk.json'),
    import('../data/colleges/world-links.json'),
  ]).then(([us, gpa, uk, world]) => ({
    us: us.default.colleges as UsCollege[],
    usSource: us.default.source as FileSource,
    usGpa: gpa.default.records as UsGpaRecord[],
    uk: uk.default.records as UkRecord[],
    worldLinks: world.default.records as WorldLink[],
  }))
  return cached
}

// Federal locale codes, grouped the way a student thinks about them.
export function settingLabel(locale: number | undefined): 'City' | 'Suburb' | 'Town' | 'Rural' | undefined {
  if (locale === undefined) return undefined
  if (locale >= 11 && locale <= 13) return 'City'
  if (locale >= 21 && locale <= 23) return 'Suburb'
  if (locale >= 31 && locale <= 33) return 'Town'
  if (locale >= 41 && locale <= 43) return 'Rural'
  return undefined
}
