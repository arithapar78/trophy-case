import 'fake-indexeddb/auto'
import { zipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { BACKUP_FORMAT, buildBackup, deleteEverything, restoreBackup } from '../../src/lib/backup'
import { db } from '../../src/lib/db'
import { getHeadshot, initialsOf, removeHeadshot, saveHeadshotFile } from '../../src/lib/headshot'
import { centredSquare, MAX_PHOTO_BYTES } from '../../src/lib/photos'
import { getResumeDetails, saveResumeDetails } from '../../src/lib/resumeDetails'
import { EMPTY_RESUME_DETAILS } from '../../src/lib/validation'

beforeEach(async () => {
  await deleteEverything()
})

describe('T18.1 headshot crop and file checks', () => {
  it('crops the centre of a wide picture', () => {
    expect(centredSquare(1000, 600)).toEqual({ sx: 200, sy: 0, size: 600 })
  })
  it('crops the centre of a tall picture', () => {
    expect(centredSquare(600, 1000)).toEqual({ sx: 0, sy: 200, size: 600 })
  })
  it('keeps a square picture whole', () => {
    expect(centredSquare(500, 500)).toEqual({ sx: 0, sy: 0, size: 500 })
  })
  it('refuses a file that is not an image, saving nothing', async () => {
    const result = await saveHeadshotFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/isn't a photo/)
    expect(await getHeadshot()).toBeUndefined()
  })
  it('refuses an image over 10 MB, saving nothing', async () => {
    const big = { type: 'image/jpeg', size: MAX_PHOTO_BYTES + 1, name: 'big.jpg' } as File
    const result = await saveHeadshotFile(big)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/10 MB/)
    expect(await getHeadshot()).toBeUndefined()
  })
  it('removes a saved headshot', async () => {
    await db.settings.put({ key: 'profileHeadshot', value: new Blob(['x'], { type: 'image/jpeg' }) })
    expect(await getHeadshot()).toBeDefined()
    await removeHeadshot()
    expect(await getHeadshot()).toBeUndefined()
  })
  it('makes initials', () => {
    expect(initialsOf('Ari Thapar')).toBe('AT')
    expect(initialsOf('  ari  ')).toBe('A')
    expect(initialsOf('')).toBe('')
    expect(initialsOf('José Luis Muñoz')).toBe('JM')
  })
})

describe('T18.6 backup with a headshot and résumé details', () => {
  const details = { ...EMPTY_RESUME_DETAILS, fullName: 'José Muñoz', email: 'jose@example.com' }

  it('round-trips the headshot and the details', async () => {
    await db.settings.put({ key: 'profileHeadshot', value: new Blob(['face'], { type: 'image/jpeg' }) })
    await saveResumeDetails(details)
    const zip = await buildBackup()
    await deleteEverything()
    expect(await getHeadshot()).toBeUndefined()

    await restoreBackup(zip)
    expect(await (await getHeadshot())!.text()).toBe('face')
    expect(await getResumeDetails()).toEqual(details)
  })

  it('round-trips with no headshot', async () => {
    const zip = await buildBackup()
    await deleteEverything()
    await restoreBackup(zip)
    expect(await getHeadshot()).toBeUndefined()
    expect(await getResumeDetails()).toBeUndefined()
  })

  it('restoring a backup without a headshot keeps the one already here', async () => {
    const zip = await buildBackup() // none inside
    await db.settings.put({ key: 'profileHeadshot', value: new Blob(['mine'], { type: 'image/jpeg' }) })
    await restoreBackup(zip)
    expect(await (await getHeadshot())!.text()).toBe('mine')
  })

  it('the backup is format 5 or newer (format 6 came with the Helper)', async () => {
    expect(BACKUP_FORMAT).toBeGreaterThanOrEqual(5)
  })

  it.each([1, 2, 3, 4])('still restores a format %i backup', async (format) => {
    const manifest = {
      app: 'trophy-case',
      format,
      exportedAt: '2026-01-01T00:00:00Z',
      achievements: [{ id: 'a1', title: 'Old win', date: '2025-05-05', category: 'School', createdAt: 1, updatedAt: 1 }],
      photos: [],
    }
    const zip = zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) })
    const summary = await restoreBackup(new Blob([zip as BlobPart]))
    expect(summary.achievements).toBe(1)
  })

  it('Delete everything removes both', async () => {
    await db.settings.put({ key: 'profileHeadshot', value: new Blob(['face'], { type: 'image/jpeg' }) })
    await saveResumeDetails(details)
    await deleteEverything()
    expect(await getHeadshot()).toBeUndefined()
    expect(await getResumeDetails()).toBeUndefined()
  })

  it('a damaged details block cannot put rubbish in', async () => {
    const manifest = {
      app: 'trophy-case',
      format: 4,
      exportedAt: 'x',
      achievements: [],
      photos: [],
      resumeDetails: { fullName: 'Ok Name', email: 'not an email', gradYear: '2028' },
    }
    const zip = zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) })
    await restoreBackup(new Blob([zip as BlobPart]))
    expect(await getResumeDetails()).toEqual({ ...EMPTY_RESUME_DETAILS, fullName: 'Ok Name', gradYear: '2028' })
  })
})
