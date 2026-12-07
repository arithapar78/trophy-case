// The one place the rules for a valid achievement live. Used by the form
// (to show inline errors) and by the save functions (so bad data can never
// be stored, whichever way it arrives).

// The server imports this file too (to check the category lists the AI is
// given), so its imports spell out ".js". See gotcha 1 in HANDOFF.md.
import { isFutureDate, isValidISODate, todayISO } from './dates.js'
import {
  ACTIVITY_IMPACTS,
  ACTIVITY_TIERS,
  COURSE_LEVELS,
  CURRICULA,
  ENGLISH_TESTS,
  EARLY_CHOICES,
  GPA_SCALES,
  HELP_WITH,
  MATTERS,
  SCHOOL_TYPES,
  SETTING_CHOICES,
  SIZE_CHOICES,
  STAGES,
  SURE_LEVELS,
  TEST_STATUSES,
  WORRIES,
  YES_NO_UNSURE,
  type ActivityTag,
  type EnglishTest,
  type Course,
  type GpaScale,
  type HelperProfile,
} from './helperTypes.js'
import {
  FALLBACK_CATEGORY,
  MAX_CATEGORY_LENGTH,
  MAX_CUSTOM_CATEGORIES,
  MAX_NAME_LENGTH,
  MAX_PHOTOS,
  STARTER_CATEGORIES,
  type Achievement,
  type AchievementInput,
} from './types.js'

export const LIMITS = {
  title: 120,
  note: 500,
  organisation: 80,
  role: 80,
  result: 80,
} as const

export type FieldErrors = Partial<Record<keyof AchievementInput | 'photos', string>>

// The cleaned-up values, ready to store. Only present when validation passes.
export type ValidAchievement = Pick<
  Achievement,
  'title' | 'date' | 'category' | 'note' | 'organisation' | 'role' | 'result'
>

export type ValidationResult =
  | { ok: true; value: ValidAchievement }
  | { ok: false; errors: FieldErrors }

// `categories` is the user's full list (starter plus their own). It
// defaults to the starter list so a caller that has not loaded the user's
// list can never accept a made-up category.
export function validateAchievement(
  input: AchievementInput,
  photoCount = 0,
  today: string = todayISO(),
  categories: readonly string[] = STARTER_CATEGORIES,
): ValidationResult {
  const errors: FieldErrors = {}

  const title = input.title.trim()
  if (title.length === 0) errors.title = 'Give it a title.'
  else if (title.length > LIMITS.title) errors.title = `Keep the title under ${LIMITS.title} characters.`

  if (!isValidISODate(input.date)) errors.date = 'Pick a real date.'
  else if (isFutureDate(input.date, today)) errors.date = "That date hasn't happened yet."

  if (!categories.includes(input.category)) errors.category = 'Pick a category.'

  const note = (input.note ?? '').trim()
  if (note.length > LIMITS.note) errors.note = `Keep the note under ${LIMITS.note} characters.`

  const organisation = (input.organisation ?? '').trim()
  if (organisation.length > LIMITS.organisation) {
    errors.organisation = `Keep this under ${LIMITS.organisation} characters.`
  }
  const role = (input.role ?? '').trim()
  if (role.length > LIMITS.role) errors.role = `Keep this under ${LIMITS.role} characters.`
  const result = (input.result ?? '').trim()
  if (result.length > LIMITS.result) errors.result = `Keep this under ${LIMITS.result} characters.`

  if (photoCount > MAX_PHOTOS) errors.photos = `You can add up to ${MAX_PHOTOS} photos.`

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      title,
      date: input.date,
      category: input.category,
      note,
      organisation,
      role,
      result,
    },
  }
}

// ---- Categories (Phase 9) ----

// Tidies a typed name: trims the ends and squashes runs of spaces, so
// "  Model   UN " and "Model UN" are the same category.
export function cleanCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export type CategoryNameResult = { ok: true; value: string } | { ok: false; error: string }

// The rules for a new or renamed category. `existing` is every name already
// on the list (leave out the one being renamed). Capitals are ignored when
// checking for a repeat, so "debate" cannot sit next to "Debate".
export function validateCategoryName(name: string, existing: readonly string[]): CategoryNameResult {
  const value = cleanCategoryName(name)
  if (value.length === 0) return { ok: false, error: 'Give the category a name.' }
  if (value.length > MAX_CATEGORY_LENGTH) return { ok: false, error: `Keep it under ${MAX_CATEGORY_LENGTH} characters.` }
  if (value.toLowerCase() === 'all') return { ok: false, error: '"All" is taken by the filter. Pick another name.' }
  const lower = value.toLowerCase()
  if (existing.some((c) => c.toLowerCase() === lower)) return { ok: false, error: 'You already have that category.' }
  return { ok: true, value }
}

// The full list in the order the app shows it: the starter ones, then the
// user's own, then Other last.
export function fullCategoryList(custom: readonly string[]): string[] {
  const starters = STARTER_CATEGORIES.filter((c) => c !== FALLBACK_CATEGORY)
  return [...starters, ...custom, FALLBACK_CATEGORY]
}

// Cleans a list of the user's own categories that came from somewhere we do
// not control: an old database, a backup file, or a request to the server.
// Drops anything that breaks the rules, repeats, or clashes with a starter
// category, and keeps at most the allowed number.
export function cleanCustomCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const kept: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const checked = validateCategoryName(item, [...STARTER_CATEGORIES, ...kept])
    if (checked.ok) kept.push(checked.value)
    if (kept.length === MAX_CUSTOM_CATEGORIES) break
  }
  return kept
}

// For the server: the category list the phone sent, checked, or the starter
// list if it sent nothing usable. The phone sends its full list, so the
// starter names are filtered out before cleaning and added back.
export function categoryListFromRequest(raw: unknown): string[] {
  if (!Array.isArray(raw)) return fullCategoryList([])
  const starters = new Set<string>(STARTER_CATEGORIES)
  const custom = raw.filter((c) => typeof c !== 'string' || !starters.has(c))
  return fullCategoryList(cleanCustomCategories(custom))
}

// For anything the AI names: a category on the list, or Other.
export function categoryOrFallback(value: unknown, categories: readonly string[]): string {
  return typeof value === 'string' && categories.includes(value) ? value : FALLBACK_CATEGORY
}

// ---- The name used to say hello (Phase 12) ----

// Trims, squashes runs of spaces and cuts to the limit. An empty result
// is fine: it just means "Hi there".
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH).trim()
}

// ---- Résumé details (Phase 18) ----

export interface ResumeDetails {
  fullName: string
  email: string
  phone: string
  location: string // city and state
  school: string
  gradYear: string
  headline: string
}

export const EMPTY_RESUME_DETAILS: ResumeDetails = {
  fullName: '',
  email: '',
  phone: '',
  location: '',
  school: '',
  gradYear: '',
  headline: '',
}

export const RESUME_LIMITS = {
  fullName: 60,
  email: 100,
  phone: 25,
  location: 60,
  school: 80,
  headline: 100,
} as const

export const MIN_GRAD_YEAR = 1980
export const MAX_GRAD_YEAR = 2100

export type ResumeDetailErrors = Partial<Record<keyof ResumeDetails, string>>

export type ResumeDetailsResult =
  | { ok: true; value: ResumeDetails }
  | { ok: false; errors: ResumeDetailErrors }

function tidy(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
}

// Every field is optional, but what is there has to make sense.
export function validateResumeDetails(input: Partial<Record<keyof ResumeDetails, unknown>>): ResumeDetailsResult {
  const value: ResumeDetails = {
    fullName: tidy(input.fullName),
    email: tidy(input.email),
    phone: tidy(input.phone),
    location: tidy(input.location),
    school: tidy(input.school),
    gradYear: tidy(input.gradYear),
    headline: tidy(input.headline),
  }
  const errors: ResumeDetailErrors = {}

  for (const field of Object.keys(RESUME_LIMITS) as (keyof typeof RESUME_LIMITS)[]) {
    if (value[field].length > RESUME_LIMITS[field]) {
      errors[field] = `Keep this to ${RESUME_LIMITS[field]} characters or fewer.`
    }
  }
  if (value.email && !errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    errors.email = "That doesn't look like an email address."
  }
  if (value.phone && !errors.phone && (!/^[0-9+().\-\s]+$/.test(value.phone) || value.phone.replace(/\D/g, '').length < 7)) {
    errors.phone = 'Use a phone number with digits only (you can add + ( ) - and spaces).'
  }
  if (value.gradYear) {
    const year = Number(value.gradYear)
    if (!/^\d{4}$/.test(value.gradYear) || year < MIN_GRAD_YEAR || year > MAX_GRAD_YEAR) {
      errors.gradYear = `Use a four-digit year, like 2028.`
    }
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value }
}

// For restoring a backup: keep every field that passes, blank the rest, so
// a damaged backup can never put rubbish on the résumé.
export function cleanResumeDetails(raw: unknown): ResumeDetails {
  const input = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const result = validateResumeDetails(input)
  if (result.ok) return result.value
  const kept = { ...EMPTY_RESUME_DETAILS }
  for (const field of Object.keys(kept) as (keyof ResumeDetails)[]) {
    const single = validateResumeDetails({ [field]: input[field] })
    if (single.ok) kept[field] = single.value[field]
  }
  return kept
}

// The email box is filled from the signed-in account only when nothing has
// been saved yet. A saved (even blank) choice is never overwritten.
export function emailToPrefill(saved: ResumeDetails | undefined, accountEmail: string | undefined): string {
  if (saved) return saved.email
  return accountEmail ?? ''
}

// ---- High School Helper intake (Phase 20) ----
//
// One function checks the whole intake. The step screens use it to show
// messages, and a backup restore uses it to keep only what is valid, so the
// rules cannot drift apart. Empty is always allowed: a student can skip.

export const HELPER_GRAD_YEAR_MIN = 2020
export const HELPER_GRAD_YEAR_MAX = 2045
export const MAX_MAJORS = 3
export const MAX_MATTERS = 3
export const MAX_HELP_WITH = 3
export const MAX_COURSES = 80

// The highest GPA each scale can hold. "Weighted" runs higher on the points scales.
const UNWEIGHTED_MAX: Record<GpaScale, number> = { '4.0': 4, '5.0': 5, '100': 100, percentage: 100, ib45: 45, other: 1000 }
const WEIGHTED_MAX: Record<GpaScale, number> = { '4.0': 6, '5.0': 6, '100': 120, percentage: 120, ib45: 45, other: 1000 }

export type HelperErrors = Record<string, string>
export interface HelperProfileResult {
  ok: boolean
  value: HelperProfile // only what passed; a bad field is left out, never repaired
  errors: HelperErrors // keyed by field, e.g. "sat.math"
}

function isBlank(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')
}

function toNumber(raw: unknown): number {
  return typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN
}

class Checker {
  errors: HelperErrors = {}

  number(path: string, raw: unknown, min: number, max: number, label: string, whole = false): number | undefined {
    if (isBlank(raw)) return undefined
    const n = toNumber(raw)
    if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n))) {
      this.errors[path] = `${label} must be ${whole ? 'a whole number ' : 'a number '}from ${min} to ${max}.`
      return undefined
    }
    return n
  }

  oneOf<T extends string>(path: string, raw: unknown, allowed: readonly T[], label: string): T | undefined {
    if (isBlank(raw)) return undefined
    if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) return raw as T
    this.errors[path] = `Pick one of the choices for ${label}.`
    return undefined
  }

  text(path: string, raw: unknown, max: number, label: string): string | undefined {
    if (isBlank(raw)) return undefined
    if (typeof raw !== 'string') {
      this.errors[path] = `${label} should be text.`
      return undefined
    }
    const value = raw.trim().replace(/\s+/g, ' ')
    if (value.length > max) {
      this.errors[path] = `Keep ${label} to ${max} characters or fewer.`
      return undefined
    }
    return value
  }

  list<T extends string>(path: string, raw: unknown, allowed: readonly T[], max: number, label: string): T[] | undefined {
    if (isBlank(raw)) return undefined
    if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string' || !(allowed as readonly string[]).includes(x))) {
      this.errors[path] = `Pick from the choices for ${label}.`
      return undefined
    }
    const unique = [...new Set(raw as T[])]
    if (unique.length > max) {
      this.errors[path] = `Pick up to ${max} for ${label}.`
      return undefined
    }
    return unique
  }

  date(path: string, raw: unknown, label: string): string | undefined {
    if (isBlank(raw)) return undefined
    if (typeof raw === 'string' && isValidISODate(raw)) return raw
    this.errors[path] = `${label} must be a real date.`
    return undefined
  }
}

function drop<T extends object>(obj: T): T | undefined {
  const kept = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))
  return Object.keys(kept).length > 0 ? (kept as T) : undefined
}

function asRecord(raw: unknown): Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
}

export function validateHelperProfile(raw: unknown): HelperProfileResult {
  const input = asRecord(raw)
  const c = new Checker()

  const scale = c.oneOf('gpaScale', input.gpaScale, GPA_SCALES, 'the grading scale')
  const unweightedMax = scale ? UNWEIGHTED_MAX[scale] : 1000
  const weightedMax = scale ? WEIGHTED_MAX[scale] : 1000
  const gpaStep = scale === '4.0' || scale === '5.0'

  const satIn = asRecord(input.sat)
  const actIn = asRecord(input.act)
  const psatIn = asRecord(input.psat)

  const aLevels = c.text('predictedALevels', input.predictedALevels, 12, 'predicted A-levels')
  let predictedALevels = aLevels?.toUpperCase()
  if (predictedALevels && !/^(A\*|[A-E]){1,5}$/.test(predictedALevels)) {
    c.errors.predictedALevels = 'Use letters like A*AA or ABB.'
    predictedALevels = undefined
  }

  const value: HelperProfile = {
    gradYear: c.number('gradYear', input.gradYear, HELPER_GRAD_YEAR_MIN, HELPER_GRAD_YEAR_MAX, 'Graduation year', true),
    country: c.text('country', input.country, 60, 'country'),
    region: c.text('region', input.region, 60, 'state or region'),
    schoolName: c.text('schoolName', input.schoolName, 80, 'school name'),
    schoolType: c.oneOf('schoolType', input.schoolType, SCHOOL_TYPES, 'school type'),
    curriculum: c.oneOf('curriculum', input.curriculum, CURRICULA, 'curriculum'),
    gpaScale: scale,
    gpaUnweighted: c.number('gpaUnweighted', input.gpaUnweighted, 0, unweightedMax, 'Your GPA'),
    gpaWeighted: c.number('gpaWeighted', input.gpaWeighted, 0, weightedMax, 'Your weighted GPA'),
    classRank: c.number('classRank', input.classRank, 1, 5000, 'Class rank', true),
    classSize: c.number('classSize', input.classSize, 1, 5000, 'Class size', true),
    sat: drop({
      status: c.oneOf('sat.status', satIn.status, TEST_STATUSES, 'the SAT'),
      readingWriting: c.number('sat.readingWriting', satIn.readingWriting, 200, 800, 'SAT Reading and Writing', true),
      math: c.number('sat.math', satIn.math, 200, 800, 'SAT Math', true),
      total: c.number('sat.total', satIn.total, 400, 1600, 'SAT total', true),
      plannedDate: c.date('sat.plannedDate', satIn.plannedDate, 'The SAT date'),
    }),
    act: drop({
      status: c.oneOf('act.status', actIn.status, TEST_STATUSES, 'the ACT'),
      composite: c.number('act.composite', actIn.composite, 1, 36, 'ACT composite', true),
      english: c.number('act.english', actIn.english, 1, 36, 'ACT English', true),
      math: c.number('act.math', actIn.math, 1, 36, 'ACT Math', true),
      reading: c.number('act.reading', actIn.reading, 1, 36, 'ACT Reading', true),
      science: c.number('act.science', actIn.science, 1, 36, 'ACT Science', true),
      plannedDate: c.date('act.plannedDate', actIn.plannedDate, 'The ACT date'),
    }),
    psat: drop({
      status: c.oneOf('psat.status', psatIn.status, TEST_STATUSES, 'the PSAT'),
      // 320 to 1520, from College Board's score page (checked 2026-12-07).
      total: c.number('psat.total', psatIn.total, 320, 1520, 'PSAT/NMSQT total', true),
      plannedDate: c.date('psat.plannedDate', psatIn.plannedDate, 'The PSAT date'),
    }),
    testOptionalPlan: typeof input.testOptionalPlan === 'boolean' ? input.testOptionalPlan : undefined,
    englishTest: checkEnglishTest(c, input.englishTest),
    predictedIb: c.number('predictedIb', input.predictedIb, 0, 45, 'Predicted IB points', true),
    predictedALevels,
    majorsSure: c.oneOf('majorsSure', input.majorsSure, SURE_LEVELS, 'how sure you are'),
    sizePreference: c.oneOf('sizePreference', input.sizePreference, SIZE_CHOICES, 'size'),
    settingPreference: c.oneOf('settingPreference', input.settingPreference, SETTING_CHOICES, 'setting'),
    yearlyBudgetUsd: c.number('yearlyBudgetUsd', input.yearlyBudgetUsd, 0, 200000, 'Budget', true),
    needsAid: c.oneOf('needsAid', input.needsAid, YES_NO_UNSURE, 'financial aid'),
    earlyInterest: c.oneOf('earlyInterest', input.earlyInterest, EARLY_CHOICES, 'early applications'),
    matters: c.list('matters', input.matters, MATTERS, MAX_MATTERS, 'what matters most'),
    stage: c.oneOf('stage', input.stage, STAGES, 'where you are now'),
    applyingThisYear: c.oneOf('applyingThisYear', input.applyingThisYear, YES_NO_UNSURE, 'applying this year'),
    helpWith: c.list('helpWith', input.helpWith, HELP_WITH, MAX_HELP_WITH, 'what you want help with'),
    worry: c.oneOf('worry', input.worry, WORRIES, 'your biggest worry'),
    stateLive: c.text('stateLive', input.stateLive, 60, 'state'),
  }

  // Free-text lists (majors, countries) are cleaned by hand: any short words, not a fixed menu.
  value.majors = freeList(c, 'majors', input.majors, MAX_MAJORS, 60, 'majors')
  value.preferredCountries = freeList(c, 'preferredCountries', input.preferredCountries, 12, 60, 'countries')

  // Weighted can never be lower than unweighted on the same scale.
  if (
    value.gpaUnweighted !== undefined &&
    value.gpaWeighted !== undefined &&
    gpaStep &&
    value.gpaWeighted < value.gpaUnweighted
  ) {
    c.errors.gpaWeighted = "Your weighted GPA can't be lower than your unweighted one."
    value.gpaWeighted = undefined
  }
  if (value.classRank !== undefined && value.classSize !== undefined && value.classRank > value.classSize) {
    c.errors.classRank = "Your rank can't be bigger than your class size."
    value.classRank = undefined
  }

  const cleaned = Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as HelperProfile
  if (typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt)) cleaned.updatedAt = input.updatedAt
  return { ok: Object.keys(c.errors).length === 0, value: cleaned, errors: c.errors }
}

// Score ranges, each read from the test owner's own page on 2026-12-07:
//  - TOEFL iBT: since 21 January 2026 the score is 1 to 6 in half points (ets.org);
//    scores from earlier tests are still on the old 0 to 120 scale, so those are allowed too.
//  - IELTS: bands 0 to 9, in whole and half bands (ielts.org).
//  - Duolingo English Test: 10 to 160 (Duolingo's own blog; its score pages could
//    not be read). Only the range is checked, not the 5-point steps.
function checkEnglishTest(c: Checker, raw: unknown): EnglishTest | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined
  // An earlier version kept this as free text. That text is ignored, not an error.
  if (typeof raw === 'string') return undefined
  const input = asRecord(raw)
  const kind = c.oneOf('englishTest', input.kind, ENGLISH_TESTS, 'the English test')
  if (isBlank(input.score)) return undefined
  const score = toNumber(input.score)
  const bad = (message: string) => {
    c.errors.englishTest = message
    return undefined
  }
  if (!kind) return bad('Pick which English test it was.')
  if (kind === 'ielts') {
    if (!(score >= 0 && score <= 9 && Number.isInteger(score * 2))) return bad('IELTS scores run from 0 to 9, in half steps like 6.5.')
  } else if (kind === 'duolingo') {
    if (!(Number.isInteger(score) && score >= 10 && score <= 160)) return bad('Duolingo scores are whole numbers from 10 to 160.')
  } else {
    const newScale = score >= 1 && score <= 6 && Number.isInteger(score * 2)
    const oldScale = Number.isInteger(score) && score > 6 && score <= 120
    if (!newScale && !oldScale) return bad('TOEFL scores are 1 to 6 in half steps (tests since January 2026), or 0 to 120 for older tests.')
  }
  return { kind, score }
}

function freeList(c: Checker, path: string, raw: unknown, max: number, each: number, label: string): string[] | undefined {
  if (isBlank(raw)) return undefined
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string')) {
    c.errors[path] = `Your ${label} should be a list of words.`
    return undefined
  }
  const items = [...new Set((raw as string[]).map((x) => x.trim().replace(/\s+/g, ' ')).filter((x) => x.length > 0))]
  if (items.some((x) => x.length > each)) {
    c.errors[path] = `Keep each of your ${label} to ${each} characters or fewer.`
    return undefined
  }
  if (items.length > max) {
    c.errors[path] = `Pick up to ${max} ${label}.`
    return undefined
  }
  return items.length > 0 ? items : undefined
}

// ---- Helper courses and activity tags ----

export type CourseResult = { ok: true; value: Course } | { ok: false; errors: HelperErrors }

export function validateCourse(raw: unknown, id: string): CourseResult {
  const input = asRecord(raw)
  const c = new Checker()
  const name = c.text('name', input.name, 80, 'the course name')
  if (!name) c.errors.name = c.errors.name ?? 'Give the course a name.'
  const gradeYear = c.number('gradeYear', input.gradeYear, 9, 12, 'The grade', true)
  if (gradeYear === undefined) c.errors.gradeYear = c.errors.gradeYear ?? 'Pick the grade (9 to 12).'
  const level = c.oneOf('level', input.level, COURSE_LEVELS, 'the level')
  if (!level) c.errors.level = c.errors.level ?? 'Pick the level.'
  const planned = input.planned === true
  const apScore = c.number('apScore', input.apScore, 1, 5, 'An AP score', true)
  if (apScore !== undefined && (level !== 'ap' || planned)) {
    c.errors.apScore = 'Only a course you took at AP level can have an AP score.'
  }
  if (Object.keys(c.errors).length > 0 || !name || gradeYear === undefined || !level) return { ok: false, errors: c.errors }
  return { ok: true, value: { id, name, gradeYear, level, planned, ...(apScore !== undefined ? { apScore } : {}) } }
}

// For restoring a backup: keep the courses that pass, drop the rest.
export function cleanCourses(raw: unknown): Course[] {
  if (!Array.isArray(raw)) return []
  const kept: Course[] = []
  for (const item of raw.slice(0, MAX_COURSES)) {
    const id = asRecord(item).id
    if (typeof id !== 'string' || id.length === 0) continue
    const result = validateCourse(item, id)
    if (result.ok) kept.push(result.value)
  }
  return kept
}

export function cleanActivityTags(raw: unknown, knownAchievementIds?: ReadonlySet<string>): ActivityTag[] {
  if (!Array.isArray(raw)) return []
  const kept: ActivityTag[] = []
  for (const item of raw) {
    const t = asRecord(item)
    if (typeof t.achievementId !== 'string' || t.achievementId.length === 0) continue
    if (knownAchievementIds && !knownAchievementIds.has(t.achievementId)) continue
    if (!(ACTIVITY_TIERS as readonly unknown[]).includes(t.tier)) continue
    if (!(ACTIVITY_IMPACTS as readonly unknown[]).includes(t.impact)) continue
    kept.push({ achievementId: t.achievementId, tier: t.tier as ActivityTag['tier'], impact: t.impact as ActivityTag['impact'] })
  }
  return kept
}
