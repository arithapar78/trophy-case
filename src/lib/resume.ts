// Everything about WHAT goes on the résumé (the words and their order),
// before any drawing: which section each category lands in, the order of
// sections and entries, and, when there are too many achievements for two
// pages, which ones are kept.

import { sanitizeForPdf } from './pdfText'
import { layoutResume, MAX_PAGES, type ResumeEntry, type ResumeModel, type ResumeSection } from './resumeLayout'
import { polishedItems, type SavedPolish } from './resumePolish'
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
export const LAST_SECTION = 'Additional Activities'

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

function newestFirst(a: { date: string; createdAt: number }, b: { date: string; createdAt: number }): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt
}

// ---- Cleaning what goes on the résumé (Phase 19). None of this changes the achievement. ----

// Sentences the AI photo reader wrote about the photo itself. They are notes
// to the user, not résumé material.
const PHOTO_TALK = [
  /\b(the|this|a|an)\s+(photo|photograph|picture|image|screenshot)\b/i,
  /\b(in|from|of)\s+the\s+(photo|picture|image)\b/i,
  /\bno\s+[\w\s-]{0,30}?(is\s+|are\s+)?(visible|shown|present|readable|legible)\b/i,
  /\bnot\s+(clearly\s+)?(visible|legible|readable)\b/i,
  /\b(can(?:'|no)?t|cannot|unable to)\s+(see|read|tell|make out|confirm)\b/i,
  /\bappears?\s+to\s+(be|show|have)\b/i,
]

export function dropPhotoTalk(note: string): string {
  const sentences = note.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? []
  return sentences
    .map((x) => x.trim())
    .filter((x) => x && !PHOTO_TALK.some((pattern) => pattern.test(x)))
    .join(' ')
}

// One thing on the résumé. It stands for one achievement, or for several that
// were merged because they are the same thing written twice.
export interface ResumeItem {
  sourceIds: string[]
  title: string
  date: string
  category: string
  role: string
  organisation: string
  result: string
  note: string
  createdAt: number
  // Set by the AI polish: its own wording and chosen section.
  section?: string
}

function normalisedTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '')
    .replace(/(19|20)\d{2}$/, '')
}

const longest = (values: string[]) => values.reduce((best, v) => (v.length > best.length ? v : best), '')

// Merges achievements with the same title (ignoring capitals, spaces,
// punctuation and a trailing year) in the same month. The newest date wins;
// the fullest note, result, role and organisation are kept.
export function mergeDuplicates(achievements: Achievement[]): ResumeItem[] {
  const groups = new Map<string, Achievement[]>()
  for (const a of achievements) {
    const key = `${normalisedTitle(a.title)}|${a.date.slice(0, 7)}`
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  return [...groups.values()].map((group) => {
    const ordered = [...group].sort(newestFirst)
    const first = ordered[0]
    return {
      sourceIds: ordered.map((a) => a.id),
      title: first.title,
      date: first.date,
      category: first.category,
      role: longest(ordered.map((a) => a.role)),
      organisation: longest(ordered.map((a) => a.organisation)),
      result: longest(ordered.map((a) => a.result)),
      note: longest(ordered.map((a) => dropPhotoTalk(a.note))),
      createdAt: first.createdAt,
    }
  })
}

// "Won gold at state debate" in Other is an award, whatever it was filed under.
const AWARD_WORDS = /\b(awards?|awarded|medal(?:ist)?s?|trophy|champions?|championship|finalists?|winners?|\d+(?:st|nd|rd|th)\s+place|(?:first|second|third)\s+place|1st|2nd|3rd)\b/i

export function sectionForItem(item: Pick<ResumeItem, 'category' | 'title' | 'result' | 'section'>): string {
  if (item.section) return item.section
  const mapped = sectionNameFor(item.category)
  const isCatchAll = mapped === LAST_SECTION || !(item.category in SECTION_FOR_CATEGORY)
  if (isCatchAll && AWARD_WORDS.test(`${item.title} ${item.result}`)) return 'Honors & Awards'
  return mapped
}

// With a graduation year, anything before 1 August four years earlier
// (before 9th grade) is "before high school". With no year, nothing is: we
// never guess.
export function highSchoolStart(gradYear: string): string | undefined {
  if (!/^\d{4}$/.test(gradYear)) return undefined
  return `${Number(gradYear) - 4}-08-01`
}

export function isBeforeHighSchool(date: string, gradYear: string): boolean {
  const start = highSchoolStart(gradYear)
  return start !== undefined && date < start
}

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
  // The résumé's own summary (written by Polish with AI). Never the Me tab's coaching summary.
  summary?: string
  // True only when there is a headshot and the user ticked "Include photo".
  showPhoto: boolean
  // The tick "Include before high school".
  includeBeforeHighSchool: boolean
  // Accepted polish, if any (Phase 19).
  polish?: SavedPolish
  // The full category list, in the order the user keeps it.
  categoryOrder: readonly string[]
}

export interface ResumePlan {
  model: ResumeModel
  // How many achievements did not fit on two pages.
  omitted: number
  // How many items are from before high school (whether or not they are left out).
  beforeHighSchool: number
  pageCount: number
}

export function goalRankingActive(input: Pick<ResumeInput, 'goal' | 'goalFirst' | 'rankings'>): boolean {
  return input.goalFirst && input.goal.trim() !== '' && input.rankings.size > 0
}

// An item's rank is its best (lowest) rank among the achievements it stands for.
function rankOf(item: ResumeItem, rankings: Map<string, Ranking>): number | undefined {
  const ranks = item.sourceIds.map((id) => rankings.get(id)?.rank).filter((r): r is number => r !== undefined)
  return ranks.length ? Math.min(...ranks) : undefined
}

function byRank(rankings: Map<string, Ranking>) {
  return (a: ResumeItem, b: ResumeItem) => {
    const ra = rankOf(a, rankings)
    const rb = rankOf(b, rankings)
    if (ra !== undefined && rb !== undefined) return ra - rb
    if (ra !== undefined) return -1
    if (rb !== undefined) return 1
    return newestFirst(a, b)
  }
}

// The order items are kept in when space runs out.
export function strongestItems(items: ResumeItem[], input: ResumeInput): ResumeItem[] {
  const list = [...items]
  if (goalRankingActive(input)) return list.sort(byRank(input.rankings))
  return list.sort((a, b) => groupPriority(a.category) - groupPriority(b.category) || newestFirst(a, b))
}

// The same ordering for plain achievements (kept for callers that have no items).
export function strongestFirst(input: ResumeInput): Achievement[] {
  const byId = new Map(input.achievements.map((a) => [a.id, a]))
  const items = mergeDuplicates(input.achievements)
  return strongestItems(items, input).map((item) => byId.get(item.sourceIds[0])!)
}

function entryFor(item: ResumeItem): ResumeEntry {
  const who = [item.role, item.organisation].map(sanitizeForPdf).filter(Boolean).join(', ')
  const result = sanitizeForPdf(item.result)
  return {
    title: sanitizeForPdf(item.title) || 'Achievement',
    date: monthYear(item.date),
    facts: [who, result].filter(Boolean),
    note: sanitizeForPdf(item.note),
  }
}

function sectionsFor(chosen: ResumeItem[], input: ResumeInput): ResumeSection[] {
  const bySection = new Map<string, ResumeItem[]>()
  for (const item of chosen) {
    const name = sectionForItem(item)
    bySection.set(name, [...(bySection.get(name) ?? []), item])
  }
  const order = goalRankingActive(input) ? byRank(input.rankings) : newestFirst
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
    .join(' \u2022 ')
}

// The résumé has contact details if there is a name, an email or a phone.
export function hasContactDetails(details: ResumeDetails | undefined, fallbackName: string): boolean {
  return Boolean(details?.fullName || details?.email || details?.phone || fallbackName)
}

function modelFor(chosen: ResumeItem[], input: ResumeInput): ResumeModel {
  return {
    name: sanitizeForPdf(input.details?.fullName || input.fallbackName),
    contact: contactLine(input.details),
    headline: sanitizeForPdf(input.details?.headline ?? ''),
    showPhoto: input.showPhoto,
    summary: sanitizeForPdf(input.summary ?? ''),
    sections: sectionsFor(chosen, input),
  }
}

// Polished entries where they are still true, original words for the rest.
export function buildItems(achievements: Achievement[], polish?: SavedPolish): ResumeItem[] {
  if (!polish) return mergeDuplicates(achievements)
  const { items, coveredIds } = polishedItems(achievements, polish)
  return [...items, ...mergeDuplicates(achievements.filter((a) => !coveredIds.has(a.id)))]
}

// The items the résumé is made from, before the page limit: merged,
// polished where the user accepted it, and without early items unless asked.
export function itemsFor(input: ResumeInput): { items: ResumeItem[]; beforeHighSchool: number } {
  const items = buildItems(input.achievements, input.polish)
  const gradYear = input.details?.gradYear ?? ''
  const early = items.filter((item) => isBeforeHighSchool(item.date, gradYear))
  const kept = input.includeBeforeHighSchool ? items : items.filter((item) => !isBeforeHighSchool(item.date, gradYear))
  return { items: kept, beforeHighSchool: early.length }
}

// Builds the résumé's words. If everything does not fit on two pages, keeps
// the strongest items that do and says how many were left out.
export function planResume(input: ResumeInput): ResumePlan {
  const { items, beforeHighSchool } = itemsFor(input)
  const ranked = strongestItems(items, input)
  const fits = (count: number) => {
    const model = modelFor(ranked.slice(0, count), input)
    return { model, pageCount: layoutResume(model).pages.length }
  }

  const all = fits(ranked.length)
  if (all.pageCount <= MAX_PAGES) return { model: all.model, omitted: 0, beforeHighSchool, pageCount: all.pageCount }

  // Find the most items that still fit. More entries never take less room.
  let low = 0
  let high = ranked.length - 1
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (fits(mid).pageCount <= MAX_PAGES) low = mid
    else high = mid - 1
  }
  const best = fits(low)
  return { model: best.model, omitted: ranked.length - low, beforeHighSchool, pageCount: best.pageCount }
}

export function resumeFileName(now: Date = new Date()): string {
  return `trophy-case-resume-${now.toISOString().slice(0, 10)}.pdf`
}
