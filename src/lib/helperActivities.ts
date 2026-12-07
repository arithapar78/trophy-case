// Phase 20, Feature 39.10: the activities, awards, jobs and programs a student
// has already saved are the Helper's activity list. They are not typed again.
// A tag (how big it was, what kind of thing it was) is stored apart and never
// changes the achievement itself.

import { liveQuery } from 'dexie'
import { db } from './db'
import { ACTIVITY_IMPACTS, ACTIVITY_TIERS, type ActivityImpact, type ActivityTag, type ActivityTier } from './helperTypes'
import type { Achievement } from './types'

export const TIER_LABELS: Record<ActivityTier, string> = {
  1: 'National or international',
  2: 'State or regional',
  3: 'School or local',
  4: 'Took part',
}

export const IMPACT_LABELS: Record<ActivityImpact, string> = {
  leadership: 'Leadership',
  award: 'Award',
  'long-commitment': 'Long commitment',
  service: 'Service',
  work: 'Work',
  other: 'Other',
}

// What an untagged achievement counts as.
export const DEFAULT_TIER: ActivityTier = 4
export const DEFAULT_IMPACT: ActivityImpact = 'other'

export interface HelperActivity {
  achievement: Achievement
  tier: ActivityTier
  impact: ActivityImpact
  tagged: boolean
}

// Every saved achievement, newest first, with its tag or the default. A tag
// whose achievement is gone is ignored.
export function joinActivities(achievements: Achievement[], tags: ActivityTag[]): HelperActivity[] {
  const byId = new Map(tags.map((t) => [t.achievementId, t]))
  return [...achievements]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .map((achievement) => {
      const tag = byId.get(achievement.id)
      return { achievement, tier: tag?.tier ?? DEFAULT_TIER, impact: tag?.impact ?? DEFAULT_IMPACT, tagged: tag !== undefined }
    })
}

export async function listActivities(): Promise<HelperActivity[]> {
  return joinActivities(await db.achievements.toArray(), await db.activityTags.toArray())
}

export function watchActivities(onChange: (items: HelperActivity[]) => void): () => void {
  const sub = liveQuery(listActivities).subscribe({ next: onChange, error: () => undefined })
  return () => sub.unsubscribe()
}

// Change one or both parts of a tag. Touches only the tag table.
export async function setActivityTag(achievementId: string, changes: { tier?: unknown; impact?: unknown }): Promise<boolean> {
  if (!(await db.achievements.get(achievementId))) return false
  const existing = await db.activityTags.get(achievementId)
  const tier = changes.tier === undefined ? (existing?.tier ?? DEFAULT_TIER) : changes.tier
  const impact = changes.impact === undefined ? (existing?.impact ?? DEFAULT_IMPACT) : changes.impact
  if (!(ACTIVITY_TIERS as readonly unknown[]).includes(tier) || !(ACTIVITY_IMPACTS as readonly unknown[]).includes(impact)) return false
  await db.activityTags.put({ achievementId, tier: tier as ActivityTier, impact: impact as ActivityImpact })
  return true
}

export interface ActivityCounts {
  total: number
  tier1or2: number
  byTier: Record<ActivityTier, number>
}

export function countActivities(items: HelperActivity[]): ActivityCounts {
  const byTier: Record<ActivityTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
  for (const i of items) byTier[i.tier] += 1
  return { total: items.length, tier1or2: byTier[1] + byTier[2], byTier }
}
