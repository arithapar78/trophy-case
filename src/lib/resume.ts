// Everything about WHAT goes on the résumé (the words and their order),
// before any drawing: which section each category lands in, the order of
// sections and entries, and, when there are too many achievements for two
// pages, which ones are kept.

import { sanitizeForPdf } from './pdfText'
import { layoutResume, MAX_PAGES, type ResumeEntry, type ResumeModel, type ResumeSection } from './resumeLayout'
import type { Achievement, Ranking } from './types'
import type { ResumeDetails } from './validation'

// How each starter category is titled on a résumé. A custom category keeps its own name.
const SECTION_FOR_CATEGORY: Record<string, string> = {
  School: 'Academics',
  Sports: 'Athletics',
  Arts: 'Arts',
  'Community Service': 'Volunteering',
  Work: 'Experience',
  'Clubs & Leadership': 'Leadership',
  Awards: 'Honors & Awards',
  Other: 'Additional Activities',
}

// Sections in the order a reader expects; customs follow, then "Additional Activities".
const SECTION_ORDER = ['Experience', 'Leadership', 'Honors & Awards', 'Academics', 'Athletics', 'Arts', 'Volunteering']
const LAST_SECTION = 'Additional Activities'

export function sectionNameFor(category: string): string {
  return SECTION_FOR_CATEGORY[category] ?? category
}

// 0 for the first section, up; customs sit between the known ones and the last.
export function sectionRank(section: string, categoryOrder: readonly string[]): number {
  const known = SECTION_ORDER.indexOf(section)
  if (known >= 0) return known
  if (section === LAST_SECTION) return 10_000
  const custom = categoryOrder.findIndex((c) => sectionNameFor(c) === section)
  return 100 + (custom >= 0 ? custom : 5_000)
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// "2026-05-10" becomes "May 2026". Fixed English names, so the file reads the
// same whatever language the phone is set to.
export function monthYear(iso: string): string {
  const [y, m] = iso.split('-').map(Number)
  return MONTHS[m - 1] && y ? `${MONTHS[m - 1]} ${y}` : ''
}

function newestFirst(a: Achievement, b: Achievement): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt
}

// Which achievements matter most when there is not room for all of them
// without a goal: Awards, then Leadership, then Experience, then the rest.
function groupPriority(category: string): number {
  if (category === 'Awards') return 0
  if (category === 'Clubs & Leadership') return 1
  if (category === 'Work') return 2
  return 3
}

export interface ResumeInput {
  achievements: Achievement[]
  rankings: Map<string, Ranking>
  goal: string
  // The user's ticked choice. It only has an effect when there is a goal and a ranking.
  goalFirst: boolean
  details?: ResumeDetails
  // Used when "Full name" was left blank (the name from the hello card).
  fallbackName: string
  summary?: string
  // True only when there is a headshot and the user ticked "Include photo".
  showPhoto: boolean
  // The full category list, in the order the user keeps it.
  categoryOrder: readonly string[]
}

export interface ResumePlan {
  model: ResumeModel
  // How many achievements did not fit on two pages.
  omitted: number
  pageCount: number
}

export function goalRankingActive(input: Pick<ResumeInput, 'goal' | 'goalFirst' | 'rankings'>): boolean {
  return input.goalFirst && input.goal.trim() !== '' && input.rankings.size > 0
}

// The order achievements are kept in when space runs out.
export function strongestFirst(input: ResumeInput): Achievement[] {
  const list = [...input.achievements]
  if (goalRankingActive(input)) {
    return list.sort((a, b) => {
      const ra = input.rankings.get(a.id)?.rank
      const rb = input.rankings.get(b.id)?.rank
      if (ra !== undefined && rb !== undefined) return ra - rb
      if (ra !== undefined) return -1
      if (rb !== undefined) return 1
      return newestFirst(a, b)
    })
  }
  return list.sort((a, b) => groupPriority(a.category) - groupPriority(b.category) || newestFirst(a, b))
}

// The order inside a section: best matches first with a goal, else newest first.
function displayOrder(input: ResumeInput): (a: Achievement, b: Achievement) => number {
  if (!goalRankingActive(input)) return newestFirst
  return (a, b) => {
    const ra = input.rankings.get(a.id)?.rank
    const rb = input.rankings.get(b.id)?.rank
    if (ra !== undefined && rb !== undefined) return ra - rb
    if (ra !== undefined) return -1
    if (rb !== undefined) return 1
    return newestFirst(a, b)
  }
}

function entryFor(a: Achievement): ResumeEntry {
  const who = [a.role, a.organisation].map(sanitizeForPdf).filter(Boolean).join(', ')
  const result = sanitizeForPdf(a.result)
  const facts = [who, result].filter(Boolean).join(' | ')
  return {
    title: sanitizeForPdf(a.title) || 'Achievement',
    date: monthYear(a.date),
    detail: [facts, sanitizeForPdf(a.note)].filter(Boolean),
  }
}

function sectionsFor(chosen: Achievement[], input: ResumeInput): ResumeSection[] {
  const bySection = new Map<string, Achievement[]>()
  for (const a of chosen) {
    const name = sectionNameFor(a.category)
    bySection.set(name, [...(bySection.get(name) ?? []), a])
  }
  const order = displayOrder(input)
  return [...bySection.entries()]
    .sort(([a], [b]) => sectionRank(a, input.categoryOrder) - sectionRank(b, input.categoryOrder) || a.localeCompare(b))
    .map(([title, list]) => ({ title: sanitizeForPdf(title), entries: list.sort(order).map(entryFor) }))
}

function contactLine(details: ResumeDetails | undefined): string {
  if (!details) return ''
  const schoolPart = [details.school, details.gradYear ? `Class of ${details.gradYear}` : ''].filter(Boolean).join(', ')
  return [details.email, details.phone, details.location, schoolPart]
    .map(sanitizeForPdf)
    .filter(Boolean)
    .join(' • ')
}

function modelFor(chosen: Achievement[], input: ResumeInput): ResumeModel {
  return {
    name: sanitizeForPdf(input.details?.fullName || input.fallbackName),
    contact: contactLine(input.details),
    headline: sanitizeForPdf(input.details?.headline ?? ''),
    showPhoto: input.showPhoto,
    summary: sanitizeForPdf(input.summary ?? ''),
    sections: sectionsFor(chosen, input),
  }
}

// Builds the résumé's words. If everything does not fit on two pages, keeps
// the strongest achievements that do and says how many were left out.
export function planResume(input: ResumeInput): ResumePlan {
  const ranked = strongestFirst(input)
  const fits = (count: number) => {
    const model = modelFor(ranked.slice(0, count), input)
    return { model, pageCount: layoutResume(model).pages.length }
  }

  const all = fits(ranked.length)
  if (all.pageCount <= MAX_PAGES) return { model: all.model, omitted: 0, pageCount: all.pageCount }

  // Find the most achievements that still fit. More entries never take less room.
  let low = 0
  let high = ranked.length - 1
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (fits(mid).pageCount <= MAX_PAGES) low = mid
    else high = mid - 1
  }
  const best = fits(low)
  return { model: best.model, omitted: ranked.length - low, pageCount: best.pageCount }
}

export function resumeFileName(now: Date = new Date()): string {
  return `trophy-case-resume-${now.toISOString().slice(0, 10)}.pdf`
}
