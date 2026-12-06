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
