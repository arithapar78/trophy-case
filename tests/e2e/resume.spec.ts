import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openFreshApp, photoFile } from './helpers/app'

async function addQuick(page: Page, title: string, category: string) {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: category, exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

async function exportResume(page: Page): Promise<Buffer> {
  const download = page.waitForEvent('download')
  await page.getByTestId('export-resume').click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^trophy-case-resume-\d{4}-\d{2}-\d{2}\.pdf$/)
  return readFileSync(await file.path())
}

test('T18.10 with nothing saved, the résumé button is disabled and says why', async ({ page }) => {
  await openFreshApp(page)
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('export-resume')).toBeDisabled()
  await expect(page.getByTestId('resume-empty-note')).toContainText('Add an achievement first')
})

test('T18.9 exports a résumé PDF, with the photo only when ticked, and sends nothing anywhere', async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'Science fair', 'School')
  await addQuick(page, 'State champion', 'Awards')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()

  await page.getByTestId('resume-details').locator('summary').click()
  await page.getByTestId('resume-fullName').fill('José Muñoz')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()

  // No headshot yet, so there is no "Include photo" box.
  await expect(page.getByTestId('resume-include-photo')).toHaveCount(0)
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET') requests.push(r.url())
  })
  const plain = await exportResume(page)
  expect(plain.subarray(0, 8).toString()).toBe('%PDF-1.4')
  expect(plain.toString('latin1')).toContain('%%EOF')

  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 800, 500))
  await expect(page.getByTestId('headshot-image')).toBeVisible()
  // Off by default.
  await expect(page.getByTestId('resume-include-photo')).not.toBeChecked()
  const stillPlain = await exportResume(page)
  expect(stillPlain.toString('latin1')).not.toContain('DCTDecode')

  await page.getByTestId('resume-include-photo').check()
  const withPhoto = await exportResume(page)
  expect(withPhoto.toString('latin1')).toContain('DCTDecode')
  expect(withPhoto.length).toBeGreaterThan(plain.length)

  // Removing the headshot removes the tick too.
  await page.getByTestId('headshot-remove').click()
  await page.getByTestId('headshot-remove-confirm').click()
  await expect(page.getByTestId('resume-include-photo')).toHaveCount(0)

  expect(requests).toEqual([])
})

test('says how many achievements did not fit on 2 pages', async ({ page }) => {
  await openFreshApp(page)
  // Put many achievements straight into the phone's storage, much faster than the form.
  await page.evaluate(async () => {
    const open = indexedDB.open('trophy-case')
    const db: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result)
      open.onerror = () => rej(open.error)
    })
    const tx = db.transaction('achievements', 'readwrite')
    for (let i = 0; i < 70; i++) {
      tx.objectStore('achievements').put({
        id: `bulk-${i}`,
        title: `Achievement number ${i} with a title of ordinary length`,
        date: `20${10 + (i % 15)}-03-15`,
        category: 'School',
        note: 'A line about what happened and why it mattered, long enough to take a full line of space.',
        organisation: 'Westlake High School',
        role: 'Member',
        result: '',
        createdAt: i,
        updatedAt: i,
      })
    }
    await new Promise((res) => (tx.oncomplete = res))
    db.close()
  })
  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('resume-omitted')).toContainText("didn't fit on 2 pages")
  const download = page.waitForEvent('download')
  await page.getByTestId('export-resume').click()
  await page.getByTestId('resume-export-anyway').click()
  const pdf = readFileSync(await (await download).path())
  expect((pdf.toString('latin1').match(/\/Type \/Page /g) ?? []).length).toBeLessThanOrEqual(2)
})

test('T19.15 empty details ask first: Fill in details opens the block, Export anyway exports', async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'Science fair', 'School')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('export-resume').click()
  await expect(page.getByTestId('resume-contact-prompt')).toBeVisible()
  await page.getByTestId('resume-fill-details').click()
  await expect(page.getByTestId('resume-contact-prompt')).toBeHidden()
  await expect(page.getByTestId('resume-fullName')).toBeVisible()

  // Asked again next time; Export anyway goes ahead.
  await page.getByTestId('export-resume').click()
  const download = page.waitForEvent('download')
  await page.getByTestId('resume-export-anyway').click()
  expect(readFileSync(await (await download).path()).subarray(0, 4).toString()).toBe('%PDF')
})

test('T19.5 early items are left out until the tick, and only when a graduation year is set', async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'Varsity swim', 'Sports')
  await page.evaluate(async () => {
    const open = indexedDB.open('trophy-case')
    const db: IDBDatabase = await new Promise((res) => (open.onsuccess = () => res(open.result)))
    const tx = db.transaction('achievements', 'readwrite')
    tx.objectStore('achievements').put({ id: 'early-1', title: 'Elementary spelling bee', date: '2015-05-01', category: 'School', note: '', organisation: '', role: '', result: '', createdAt: 1, updatedAt: 1 })
    await new Promise((res) => (tx.oncomplete = res))
    db.close()
  })
  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('resume-include-early')).toHaveCount(0) // no graduation year: nothing is guessed

  await page.getByTestId('resume-details').locator('summary').click()
  await page.getByTestId('resume-gradYear').fill('2028')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()
  await expect(page.getByTestId('resume-early-count')).toContainText('1 earlier item left out')
  await page.getByTestId('resume-include-early').check()
  await expect(page.getByTestId('resume-early-count')).toContainText('included')
})
