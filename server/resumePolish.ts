// Polish with AI, server side: rewrites each achievement as a short résumé
// line, fixes spelling and grammar, merges duplicates, picks sections and
// writes the résumé's own summary. Text only. MOCK with no key. Stores nothing.
//
// The model is never trusted: every line it returns is checked against the
// achievement's own words (src/lib/polishCheck.ts). A line that adds a
// fact, speaks in the first person or is too long is dropped, and the app
// then uses the original wording for that achievement.

import {
  MAX_ACHIEVEMENTS_PER_REQUEST,
  type AchievementSummary,
  type PolishedAnswer,
  type ResumePolish,
  type ResumePolishRequest,
  type ResumePolishResponse,
} from '../src/lib/aiTypes.js'
import {
  MAX_MERGE_GROUP,
  MAX_NOTE_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TITLE_LENGTH,
  checkPolishedNote,
  checkPolishedSummary,
  checkPolishedTitle,
  nameWords,
  similarTitles,
} from '../src/lib/polishCheck.js'
import { allowedSections } from '../src/lib/resumeSections.js'
import { MAX_GOAL_LENGTH } from '../src/lib/types.js'
import { categoryListFromRequest } from '../src/lib/validation.js'
import { realCallText, salvageObjects, type CallText } from './goalAdvice.js'

export interface PolishOptions {
  apiKey?: string
  callText?: CallText
}

export function isResumeRequest(body: unknown): boolean {
  return typeof body === 'object' && body !== null && (body as { mode?: unknown }).mode === 'resume'
}

function isItem(value: unknown): value is AchievementSummary {
  if (typeof value !== 'object' || value === null) return false
  const a = value as Partial<AchievementSummary>
  return (
    typeof a.id === 'string' &&
    typeof a.title === 'string' &&
    typeof a.category === 'string' &&
    typeof a.date === 'string' &&
    ['note', 'organisation', 'role', 'result'].every((k) => typeof (a as Record<string, unknown>)[k] === 'string')
  )
}

// Only these fields are read, so anything extra a client sends (a photo, an
// email) is never passed on.
export function checkPolishRequest(body: unknown): ResumePolishRequest | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const b = body as Record<string, unknown>
  if (b.mode !== 'resume' || typeof b.name !== 'string' || typeof b.goal !== 'string') return undefined
  if (b.name.length > 100 || b.goal.length > MAX_GOAL_LENGTH) return undefined
  if (!Array.isArray(b.achievements) || b.achievements.length > MAX_ACHIEVEMENTS_PER_REQUEST || !b.achievements.every(isItem)) return undefined
  const achievements = (b.achievements as AchievementSummary[]).map(({ id, title, category, date, note, organisation, role, result }) => ({
    id, title, category, date, note, organisation, role, result,
  }))
  return { mode: 'resume', name: b.name, goal: b.goal, categories: categoryListFromRequest(b.categories), achievements }
}

function describe(a: AchievementSummary): string {
  const extras = [a.organisation && `organisation: ${a.organisation}`, a.role && `role: ${a.role}`, a.result && `result: ${a.result}`, a.note && `note: ${a.note}`]
    .filter(Boolean)
    .join('; ')
  return `"${a.title}" (${a.category}, ${a.date})${extras ? ` ${extras}` : ''}`
}

export function polishPrompt(req: ResumePolishRequest): string {
  const numbered = req.achievements.map((a, i) => `${i + 1}. ${describe(a)}`).join('\n')
  const sections = allowedSections(req.categories).join(', ')
  return `You are helping a student (13 to 18) turn their record of achievements into clean résumé text.${req.goal.trim() ? `\nTheir goal: "${req.goal.trim()}"` : ''}

Their achievements, numbered:
${numbered}

Reply with JSON only, no other text, in exactly this shape:
{"summary": string, "entries": [{"from": [number, ...], "title": string, "line": string, "section": string}, ...]}

Rules:
- Every achievement number appears in exactly one entry's "from". If two or more numbers are the SAME thing written twice (the same program, event or award, maybe with a typo), put them together in one entry, at most ${MAX_MERGE_GROUP}. Different events are never merged.
- "title": the name of the achievement, spelling fixed, at most ${MAX_TITLE_LENGTH} characters.
- "line": one short résumé line about what was done or achieved. Start with an action verb ("Led", "Won", "Built", "Organized"). Never use "I", "my", "me" or "you". Spelling and grammar fixed. At most ${MAX_NOTE_LENGTH} characters. Finish the sentence; never cut it off or use "...". Empty string if the achievement says nothing more than its title.
- "section": exactly one of: ${sections}. Pick where it clearly belongs (a debate award goes under Honors & Awards). If unsure, use "".
- "summary": 2 to 3 lines for the top of a résumé, in a professional tone, about what this record shows. No "I", no "you", no names, no weaknesses, no advice. At most ${MAX_SUMMARY_LENGTH} characters. Empty string if the record is too thin.
- ONLY use facts that are in the list above. Never add or change a number, year, date, place, school, award, team or name. Never write the student's name. You may only fix spelling, fix grammar and reword.`
}

function sourceTextOf(items: AchievementSummary[]): string {
  return items.map((a) => `${a.title} ${a.note} ${a.organisation} ${a.role} ${a.result} ${a.category}`).join(' ')
}

const clean = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

// Turns the model's answer into checked entries. Anything doubtful is left
// out: the app uses the original wording for those achievements.
export function parsePolish(text: string, req: ResumePolishRequest): ResumePolish | undefined {
  const top = salvageObjects(text).find((o) => Array.isArray(o.entries) || typeof o.summary === 'string')
  if (!top) return undefined
  const allSource = `${sourceTextOf(req.achievements)} ${req.goal}`
  const sections = new Set(allowedSections(req.categories))
  const student = nameWords(req.name)

  const used = new Set<number>()
  const entries: PolishedAnswer[] = []
  for (const raw of Array.isArray(top.entries) ? top.entries : []) {
    if (typeof raw !== 'object' || raw === null) continue
    const e = raw as Record<string, unknown>
    const numbers = Array.isArray(e.from) ? e.from : []
    const picked: number[] = []
    for (const n of numbers) {
      if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= req.achievements.length && !used.has(n) && !picked.includes(n)) picked.push(n)
    }
    if (picked.length === 0 || picked.length > MAX_MERGE_GROUP || picked.length !== numbers.length) continue
    const sources = picked.map((n) => req.achievements[n - 1])
    // Merged achievements must really look like the same thing.
    const base = sources[0].title
    if (!sources.every((s) => similarTitles(base, s.title))) continue

    const title = clean(e.title)
    const note = clean(e.line)
    const source = sourceTextOf(sources)
    if (!checkPolishedTitle(title, source, student).ok || !checkPolishedNote(note, source, student).ok) continue

    const section = clean(e.section)
    picked.forEach((n) => used.add(n))
    entries.push({ sourceIds: sources.map((s) => s.id), title, note, section: sections.has(section) ? section : '' })
  }

  const summary = clean(top.summary)
  const summaryOk = summary !== '' && checkPolishedSummary(summary, allSource, student).ok
  if (entries.length === 0 && !summaryOk) return undefined
  return { summary: summaryOk ? summary : '', entries }
}

const normal = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '')

export function mockPolish(req: ResumePolishRequest): ResumePolish {
  const groups = new Map<string, AchievementSummary[]>()
  for (const a of req.achievements) groups.set(normal(a.title), [...(groups.get(normal(a.title)) ?? []), a])
  return {
    summary: `MOCK: a sample résumé summary, because no API key is set on this server. ${req.achievements.length} achievement${req.achievements.length === 1 ? '' : 's'} recorded.`,
    entries: [...groups.values()].map((group) => ({
      sourceIds: group.map((a) => a.id),
      title: group[0].title,
      note: `MOCK polish: ${group[0].note || group[0].result || group[0].title}`.slice(0, 140),
      section: '',
    })),
  }
}

export async function polishResume(body: unknown, options: PolishOptions = {}): Promise<ResumePolishResponse> {
  const req = checkPolishRequest(body)
  if (!req) return { ok: false, message: "Couldn't read your achievements. Try again." }
  if (req.achievements.length === 0) return { ok: false, message: 'Add an achievement first, then polish.' }
  if (!options.apiKey) return { ok: true, polish: mockPolish(req), mock: true }

  const callText = options.callText ?? (await realCallText(options.apiKey))
  try {
    const answer = await callText(polishPrompt(req), 4000)
    const polish = parsePolish(answer, req)
    if (!polish) return { ok: false, message: "The AI's answer came back muddled. Try again." }
    return { ok: true, polish, mock: false }
  } catch {
    return { ok: false, message: "The AI couldn't polish your résumé right now. Try again in a minute." }
  }
}
