// Phase 20, Feature 39: the shapes of what the High School Helper keeps on the
// device. No imports on purpose: validation.ts (which the server also reads)
// uses these types, so this file must stay plain.

export const GPA_SCALES = ['4.0', '5.0', '100', 'percentage', 'ib45', 'other'] as const
export type GpaScale = (typeof GPA_SCALES)[number]

export const SCHOOL_TYPES = ['public', 'private', 'international', 'homeschool'] as const
export type SchoolType = (typeof SCHOOL_TYPES)[number]

export const CURRICULA = ['us', 'ib', 'a-levels', 'cbse-icse', 'other'] as const
export type Curriculum = (typeof CURRICULA)[number]

export const TEST_STATUSES = ['taken', 'planned', 'none'] as const
export type TestStatus = (typeof TEST_STATUSES)[number]

export const SURE_LEVELS = ['sure', 'considering', 'undecided'] as const
export type SureLevel = (typeof SURE_LEVELS)[number]

export const SIZE_CHOICES = ['small', 'medium', 'large', 'any'] as const
export type SizeChoice = (typeof SIZE_CHOICES)[number]

export const SETTING_CHOICES = ['city', 'suburb', 'town', 'rural', 'any'] as const
export type SettingChoice = (typeof SETTING_CHOICES)[number]

export const YES_NO_UNSURE = ['yes', 'no', 'unsure'] as const
export type YesNoUnsure = (typeof YES_NO_UNSURE)[number]

export const EARLY_CHOICES = ['early-decision', 'early-action', 'regular', 'unsure'] as const
export type EarlyChoice = (typeof EARLY_CHOICES)[number]

export const MATTERS = ['cost', 'location', 'campus-life', 'major-strength', 'size'] as const
export type Matter = (typeof MATTERS)[number]

export const STAGES = ['exploring', 'building-list', 'essays', 'preparing', 'applying'] as const
export type Stage = (typeof STAGES)[number]

export const HELP_WITH = ['chances', 'colleges', 'activities', 'essays', 'tests', 'deadlines', 'courses'] as const
export type HelpWith = (typeof HELP_WITH)[number]

export const WORRIES = ['grades', 'tests', 'activities', 'essays', 'cost', 'choosing', 'deadlines', 'where-to-start'] as const
export type Worry = (typeof WORRIES)[number]

export const ENGLISH_TESTS = ['toefl', 'ielts', 'duolingo'] as const
export type EnglishTestKind = (typeof ENGLISH_TESTS)[number]

export interface EnglishTest {
  kind: EnglishTestKind
  score: number
}

export interface SatInfo {
  status?: TestStatus
  readingWriting?: number
  math?: number
  total?: number
  plannedDate?: string // YYYY-MM-DD
}

export interface ActInfo {
  status?: TestStatus
  composite?: number
  english?: number
  math?: number
  reading?: number
  science?: number
  plannedDate?: string
}

export interface PsatInfo {
  status?: TestStatus
  total?: number
  plannedDate?: string
}

// Everything the intake asks. Every field is optional: a student can skip
// anything, and nothing is shown that the student did not enter.
export interface HelperProfile {
  // About you
  gradYear?: number
  country?: string
  region?: string // state or region
  schoolName?: string
  schoolType?: SchoolType
  curriculum?: Curriculum
  // Grades
  gpaScale?: GpaScale
  gpaUnweighted?: number
  gpaWeighted?: number
  classRank?: number
  classSize?: number
  // Tests
  sat?: SatInfo
  act?: ActInfo
  psat?: PsatInfo
  testOptionalPlan?: boolean
  englishTest?: EnglishTest
  predictedIb?: number
  predictedALevels?: string // e.g. "A*AA"
  // Interests
  majors?: string[]
  majorsSure?: SureLevel
  // Preferences
  preferredCountries?: string[]
  sizePreference?: SizeChoice
  settingPreference?: SettingChoice
  yearlyBudgetUsd?: number
  needsAid?: YesNoUnsure
  earlyInterest?: EarlyChoice
  matters?: Matter[]
  // Where you are now
  stage?: Stage
  applyingThisYear?: YesNoUnsure
  helpWith?: HelpWith[]
  worry?: Worry
  // Optional context (only the state you live in, for in-state tuition)
  stateLive?: string
  updatedAt?: number
}

export const COURSE_LEVELS = ['regular', 'honors', 'ap', 'ib-hl', 'ib-sl', 'dual-enrollment', 'a-level'] as const
export type CourseLevel = (typeof COURSE_LEVELS)[number]

export interface Course {
  id: string
  name: string
  gradeYear: number // 9 to 12
  level: CourseLevel
  planned: boolean // a course the student has not taken yet
  apScore?: number // 1 to 5, only for an AP course already taken
}

export const ACTIVITY_TIERS = [1, 2, 3, 4] as const
export type ActivityTier = (typeof ACTIVITY_TIERS)[number]

export const ACTIVITY_IMPACTS = ['leadership', 'award', 'long-commitment', 'service', 'work', 'other'] as const
export type ActivityImpact = (typeof ACTIVITY_IMPACTS)[number]

// Stored apart from the achievement, so tagging never changes it.
export interface ActivityTag {
  achievementId: string
  tier: ActivityTier
  impact: ActivityImpact
}

export interface SavedCollege {
  id: string // the college's id in the college data
  addedAt: number
}
