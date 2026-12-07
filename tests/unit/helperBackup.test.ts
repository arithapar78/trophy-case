// Phase 20, T20.14: the Helper's answers are in the backup, come back from it,
// and are wiped by Delete everything.

import { unzipSync, zipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { createAchievement } from '../../src/lib/achievements'
import { BACKUP_FORMAT, buildBackup, deleteEverything, restoreBackup } from '../../src/lib/backup'
import { db } from '../../src/lib/db'
import { getHelperProfile, saveHelperProfile } from '../../src/lib/helperProfile'

async function reset() {
  await deleteEverything()
}

beforeEach(reset)

async function fillHelper() {
  const a = await createAchievement({ title: 'Robotics regional', date: '2026-03-01', category: 'School' })
  await saveHelperProfile({ gradYear: 2028, gpaScale: '4.0', gpaUnweighted: 3.8, majors: ['Engineering'], sat: { status: 'taken', math: 750 } })
  await db.courses.put({ id: 'c1', name: 'AP Calculus', gradeYear: 11, level: 'ap', planned: false, apScore: 5 })
  await db.activityTags.put({ achievementId: a.id, tier: 2, impact: 'award' })
  await db.savedColleges.put({ id: 'us-166027', addedAt: 100 })
  return a
}

describe('T20.14 backup format 6', () => {
  it('is format 6', () => {
    expect(BACKUP_FORMAT).toBe(6)
  })

  it('round-trips the profile, courses, tags and saved list', async () => {
    const a = await fillHelper()
    const before = await getHelperProfile()
    const zip = await buildBackup()
    await deleteEverything()
    expect(await db.courses.count()).toBe(0)
    await restoreBackup(zip)
    expect(await getHelperProfile()).toEqual(before)
    expect(await db.courses.toArray()).toEqual([{ id: 'c1', name: 'AP Calculus', gradeYear: 11, level: 'ap', planned: false, apScore: 5 }])
    expect(await db.activityTags.toArray()).toEqual([{ achievementId: a.id, tier: 2, impact: 'award' }])
    expect(await db.savedColleges.toArray()).toEqual([{ id: 'us-166027', addedAt: 100 }])
  })

  it('restoring twice changes nothing', async () => {
    await fillHelper()
    const zip = await buildBackup()
    await restoreBackup(zip)
    await restoreBackup(zip)
    expect(await db.courses.count()).toBe(1)
    expect(await db.savedColleges.count()).toBe(1)
  })

  it('formats 1 to 5 still restore, and a backup without Helper data leaves the phone alone', async () => {
    await fillHelper()
    const old = zipSync({
      'manifest.json': new TextEncoder().encode(JSON.stringify({ app: 'trophy-case', format: 5, exportedAt: 'x', achievements: [], photos: [] })),
    })
    await restoreBackup(new Blob([old as BlobPart]))
    expect((await getHelperProfile()).gradYear).toBe(2028)
    expect(await db.courses.count()).toBe(1)
    expect(await db.savedColleges.count()).toBe(1)
  })

  it('throws away damaged Helper data in a backup instead of storing it', async () => {
    const manifest = {
      app: 'trophy-case',
      format: 6,
      exportedAt: 'x',
      achievements: [],
      photos: [],
      helperProfile: { gradYear: 2028, sat: { math: 99999 }, schoolType: 'castle' },
      helperCourses: [{ id: 'bad', name: '', gradeYear: 40, level: 'ap' }, { id: 'ok', name: 'Art', gradeYear: 10, level: 'honors' }],
      helperActivityTags: [{ achievementId: 'nowhere', tier: 1, impact: 'work' }],
      helperSavedColleges: [{ id: 'us-1', addedAt: 5 }, { id: 7 }, 'junk'],
    }
    await restoreBackup(new Blob([zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) }) as BlobPart]))
    expect(await getHelperProfile()).toEqual({ gradYear: 2028 })
    expect((await db.courses.toArray()).map((c) => c.id)).toEqual(['ok'])
    expect(await db.activityTags.count()).toBe(0)
    expect(await db.savedColleges.toArray()).toEqual([{ id: 'us-1', addedAt: 5 }])
  })

  it('puts the Helper data in the manifest of the zip', async () => {
    await fillHelper()
    const files = unzipSync(new Uint8Array(await (await buildBackup()).arrayBuffer()))
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']))
    expect(manifest.format).toBe(6)
    expect(manifest.helperProfile.gradYear).toBe(2028)
    expect(manifest.helperCourses).toHaveLength(1)
  })

  it('Delete everything clears all of it', async () => {
    await fillHelper()
    await deleteEverything()
    expect(await getHelperProfile()).toEqual({})
    expect(await db.courses.count()).toBe(0)
    expect(await db.activityTags.count()).toBe(0)
    expect(await db.savedColleges.count()).toBe(0)
  })
})
