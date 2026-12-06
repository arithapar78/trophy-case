// The one place the rules for a valid achievement live. Used by the form
// (to show inline errors) and by the save functions (so bad data can never
// be stored, whichever way it arrives).

// The server imports this file too (to check the category lists the AI is
// given), so its imports spell out ".js". See gotcha 1 in HANDOFF.md.
import { isFutureDate, isValidISODate, todayISO } from './dates.js'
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
