// The user's accepted "Polish with AI" text, kept as résumé-only wording
// next to the achievements, never in place of them. This file is the pure
// part: what is stored, and how stored text is turned back into résumé items.

import type { ResumeItem } from './resume'
import type { Achievement } from './types'

// One polished entry. It may stand for several achievements the AI merged.
export interface PolishedEntry {
  sourceIds: string[]
  // updatedAt of each source when it was polished. If an achievement has
  // been edited since, this entry is "changed since polish" and not used.
  sourceUpdatedAt: Record<string, number>
  title: string
  note: string
  section: string
}

export interface SavedPolish {
  writtenAt: number
  summary: string // the résumé's own summary; may be empty
  entries: PolishedEntry[]
}

export type EntryState = 'current' | 'changed' | 'gone'

export function entryState(entry: PolishedEntry, byId: Map<string, Achievement>): EntryState {
  let changed = false
  for (const id of entry.sourceIds) {
    const a = byId.get(id)
    if (!a) return 'gone'
    if (a.updatedAt !== entry.sourceUpdatedAt[id]) changed = true
  }
  return changed ? 'changed' : 'current'
}

const longest = (values: string[]) => values.reduce((best, v) => (v.length > best.length ? v : best), '')

// Polished entries still true to their achievements, as résumé items, plus
// the achievements they cover (so the rest use their original words) and
// how many were skipped because the achievement was edited afterwards.
export function polishedItems(achievements: Achievement[], polish: SavedPolish) {
  const byId = new Map(achievements.map((a) => [a.id, a]))
  const items: ResumeItem[] = []
  const coveredIds = new Set<string>()
  let changed = 0
  for (const entry of polish.entries) {
    const state = entryState(entry, byId)
    if (state === 'changed') changed++
    if (state !== 'current') continue
    const sources = entry.sourceIds
      .map((id) => byId.get(id)!)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    const first = sources[0]
    items.push({
      sourceIds: entry.sourceIds,
      title: entry.title,
      date: first.date,
      category: first.category,
      role: longest(sources.map((a) => a.role)),
      organisation: longest(sources.map((a) => a.organisation)),
      result: longest(sources.map((a) => a.result)),
      note: entry.note,
      createdAt: first.createdAt,
      section: entry.section,
    })
    entry.sourceIds.forEach((id) => coveredIds.add(id))
  }
  return { items, coveredIds, changed }
}

// How many polished entries no longer match their achievements.
export function changedSincePolish(achievements: Achievement[], polish: SavedPolish): number {
  return polishedItems(achievements, polish).changed
}

// ---- From the AI's answer to the review screen to storage ----

import type { ResumePolish } from './aiTypes'

// One row of the review screen: the original words, the polished words, and
// whether the user is keeping the polished version.
export interface DraftEntry {
  entry: PolishedEntry
  use: boolean
}

export interface PolishDraft {
  summary: string
  useSummary: boolean
  entries: DraftEntry[]
  mock: boolean
}

// Everything is on by default: "Use all". The user undoes single lines.
export function buildDraft(answer: ResumePolish, achievements: Achievement[], mock: boolean): PolishDraft {
  const byId = new Map(achievements.map((a) => [a.id, a]))
  const entries: DraftEntry[] = []
  for (const e of answer.entries) {
    const sources = e.sourceIds.map((id) => byId.get(id)).filter((a): a is Achievement => a !== undefined)
    if (sources.length !== e.sourceIds.length || sources.length === 0) continue
    entries.push({
      use: true,
      entry: {
        sourceIds: e.sourceIds,
        sourceUpdatedAt: Object.fromEntries(sources.map((a) => [a.id, a.updatedAt])),
        title: e.title,
        note: e.note,
        section: e.section,
      },
    })
  }
  return { summary: answer.summary, useSummary: answer.summary !== '', entries, mock }
}

// What is kept when the user confirms. A line they undid is simply not stored,
// so the résumé uses the original wording for it.
export function savedFromDraft(draft: PolishDraft, now: number): SavedPolish {
  return {
    writtenAt: now,
    summary: draft.useSummary ? draft.summary : '',
    entries: draft.entries.filter((d) => d.use).map((d) => d.entry),
  }
}

// For a backup being restored: keep only what has the right shape.
export function cleanSavedPolish(raw: unknown): SavedPolish | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.entries) || typeof r.writtenAt !== 'number') return undefined
  const entries: PolishedEntry[] = []
  for (const e of r.entries) {
    if (typeof e !== 'object' || e === null) continue
    const x = e as Record<string, unknown>
    const ids = Array.isArray(x.sourceIds) ? x.sourceIds.filter((i): i is string => typeof i === 'string') : []
    const updated = typeof x.sourceUpdatedAt === 'object' && x.sourceUpdatedAt !== null ? (x.sourceUpdatedAt as Record<string, unknown>) : {}
    if (ids.length === 0 || ids.length > 4 || typeof x.title !== 'string' || typeof x.note !== 'string') continue
    if (!ids.every((id) => typeof updated[id] === 'number')) continue
    entries.push({
      sourceIds: ids,
      sourceUpdatedAt: Object.fromEntries(ids.map((id) => [id, updated[id] as number])),
      title: x.title.slice(0, 120),
      note: x.note.slice(0, 300),
      section: typeof x.section === 'string' ? x.section.slice(0, 60) : '',
    })
  }
  return { writtenAt: r.writtenAt, summary: typeof r.summary === 'string' ? r.summary.slice(0, 600) : '', entries }
}
