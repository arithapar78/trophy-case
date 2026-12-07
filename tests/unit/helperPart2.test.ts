// Phase 20, Feature 39.8 to 39.12: courses, AP scores, and activities from
// the saved achievements.

import { beforeEach, describe, expect, it } from 'vitest'
import { createAchievement, deleteAchievement, updateAchievement } from '../../src/lib/achievements'
import { db } from '../../src/lib/db'
import { countCourses, removeCourse, saveCourse, sortCourses } from '../../src/lib/helperCourses'
import { DEFAULT_IMPACT, DEFAULT_TIER, countActivities, listActivities, setActivityTag } from '../../src/lib/helperActivities'
import { MAX_COURSES } from '../../src/lib/validation'

beforeEach(async () => {
  await db.courses.clear()
  await db.activityTags.clear()
  await db.achievements.clear()
})

describe('courses', () => {
  it('adds, changes and removes a course', async () => {
    const added = await saveCourse({ name: 'AP Biology', gradeYear: 11, level: 'ap', planned: false, apScore: 4 })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const changed = await saveCourse({ name: 'AP Biology', gradeYear: 11, level: 'ap', planned: false, apScore: 5 }, added.course.id)
    expect(changed.ok && changed.course.id).toBe(added.course.id)
    expect(await db.courses.count()).toBe(1)
    expect((await db.courses.get(added.course.id))?.apScore).toBe(5)
    await removeCourse(added.course.id)
    expect(await db.courses.count()).toBe(0)
  })

  it('refuses a bad course with a message and stores nothing', async () => {
    const r = await saveCourse({ name: '', gradeYear: 14, level: 'ap' })
    expect(r.ok).toBe(false)
    expect(await db.courses.count()).toBe(0)
  })

  it('stops at the most courses it keeps', async () => {
    for (let i = 0; i < MAX_COURSES; i++) await saveCourse({ name: `Course ${i}`, gradeYear: 10, level: 'regular' })
    const extra = await saveCourse({ name: 'One too many', gradeYear: 10, level: 'regular' })
    expect(extra.ok).toBe(false)
    expect(await db.courses.count()).toBe(MAX_COURSES)
  })

  it('sorts like a transcript and counts taken, planned and AP', async () => {
    const mk = (name: string, gradeYear: number, level: string, planned = false, apScore?: number) => ({ id: name, name, gradeYear, level, planned, apScore }) as never
    const list = sortCourses([mk('Z', 12, 'ap', true), mk('B', 10, 'honors'), mk('A', 10, 'regular'), mk('AP Chem', 11, 'ap', false, 3)])
    expect(list.map((c) => c.name)).toEqual(['A', 'B', 'AP Chem', 'Z'])
    expect(countCourses(list)).toMatchObject({ total: 4, taken: 3, planned: 1, advancedTaken: 1, apTaken: 1, apPlanned: 1, apScores: [3] })
  })
})

describe('T20.19 activities come from the saved achievements', () => {
  it('lists every achievement, newest first, untagged as tier 4', async () => {
    const old = await createAchievement({ title: 'Chess club', date: '2025-01-10', category: 'School' })
    const recent = await createAchievement({ title: 'State debate', date: '2026-04-02', category: 'School' })
    const items = await listActivities()
    expect(items.map((i) => i.achievement.id)).toEqual([recent.id, old.id])
    expect(items.every((i) => i.tier === DEFAULT_TIER && i.impact === DEFAULT_IMPACT && !i.tagged)).toBe(true)
  })

  it('a new achievement shows up by itself', async () => {
    expect(await listActivities()).toHaveLength(0)
    await createAchievement({ title: 'First job', date: '2026-06-01', category: 'School' })
    expect(await listActivities()).toHaveLength(1)
  })

  it('keeps a tag, and never changes the achievement', async () => {
    const a = await createAchievement({ title: 'State debate', date: '2026-04-02', category: 'School', note: 'Quarterfinals' })
    const before = await db.achievements.get(a.id)
    expect(await setActivityTag(a.id, { tier: 2, impact: 'award' })).toBe(true)
    expect(await setActivityTag(a.id, { impact: 'leadership' })).toBe(true) // tier is kept
    const [item] = await listActivities()
    expect(item).toMatchObject({ tier: 2, impact: 'leadership', tagged: true })
    expect(await db.achievements.get(a.id)).toEqual(before)
  })

  it('refuses a tier or impact that is not on the menu', async () => {
    const a = await createAchievement({ title: 'Robotics', date: '2026-03-01', category: 'School' })
    expect(await setActivityTag(a.id, { tier: 5 })).toBe(false)
    expect(await setActivityTag(a.id, { impact: 'fame' })).toBe(false)
    expect(await db.activityTags.count()).toBe(0)
  })

  it('refuses a tag for an achievement that does not exist', async () => {
    expect(await setActivityTag('nope', { tier: 1 })).toBe(false)
  })

  it('a tag survives editing the achievement; a deleted achievement drops out of the list', async () => {
    const a = await createAchievement({ title: 'Robotics', date: '2026-03-01', category: 'School' })
    await setActivityTag(a.id, { tier: 1, impact: 'award' })
    await updateAchievement(a.id, { title: 'Robotics worlds', date: '2026-03-01', category: 'School' })
    expect((await listActivities())[0]).toMatchObject({ tier: 1, tagged: true })
    await deleteAchievement(a.id)
    expect(await listActivities()).toHaveLength(0)
  })

  it('counts tiers, and strong activities are tier 1 or 2', async () => {
    const a = await createAchievement({ title: 'A', date: '2026-01-01', category: 'School' })
    await createAchievement({ title: 'B', date: '2026-01-02', category: 'School' })
    await setActivityTag(a.id, { tier: 1 })
    expect(countActivities(await listActivities())).toEqual({ total: 2, tier1or2: 1, byTier: { 1: 1, 2: 0, 3: 0, 4: 1 } })
  })
})
