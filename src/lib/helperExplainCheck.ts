// Phase 20, Feature 40.10: the checks on the AI's explanation. The model is
// never trusted: an explanation that contains a percentage, names a different
// tier from the one the formula gave, or promises an outcome is thrown away,
// and the app shows its own plain computed sentence instead.

import type { HelperExplainSchool, HelperExplanation } from './aiTypes.js'

export const MAX_EXPLANATION_LENGTH = 400
export const MAX_OVERVIEW_LENGTH = 500

const TIER_WORDS = ['reach', 'target', 'safety'] as const

const PERCENT = /%|\bpercent\b|\bper cent\b|\b\d+\s*(in|out of)\s*\d+\b/i
const PROMISE = /\b(guarantee[ds]?|definitely|you will (get|be) (in|admitted|accepted)|certain to)\b/i

// The overview can talk about all three tiers; it only may not state a
// percentage or promise anything.
export function overviewIsClean(text: string): boolean {
  return text.length > 0 && !PERCENT.test(text) && !PROMISE.test(text)
}

export function explanationIsClean(text: string, tier: HelperExplainSchool['tier']): boolean {
  if (!overviewIsClean(text)) return false
  const found = text.toLowerCase().match(/\b(reach|target|safety)\b/g) ?? []
  return found.every((w) => w === tier) && TIER_WORDS.includes(tier)
}

// Keeps only entries for schools that were sent, once each, that pass the
// checks. A rejected school simply has no AI text.
export function acceptExplanations(raw: unknown, schools: readonly HelperExplainSchool[]): HelperExplanation[] {
  if (!Array.isArray(raw)) return []
  const byNumber = new Map(schools.map((s) => [s.n, s]))
  const seen = new Set<number>()
  const out: HelperExplanation[] = []
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) continue
    const { n, text } = entry as { n?: unknown; text?: unknown }
    if (typeof n !== 'number' || typeof text !== 'string') continue
    const school = byNumber.get(n)
    if (!school || seen.has(n)) continue
    const clean = text.trim().slice(0, MAX_EXPLANATION_LENGTH)
    if (!explanationIsClean(clean, school.tier)) continue
    seen.add(n)
    out.push({ n, text: clean })
  }
  return out
}
