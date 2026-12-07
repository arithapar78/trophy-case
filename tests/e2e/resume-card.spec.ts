import { expect, test, type Page } from '@playwright/test'
import { openFreshApp, photoFile } from './helpers/app'

async function addQuick(page: Page, title: string, category = 'School') {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: category, exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

const me = (page: Page) => page.getByRole('tab', { name: 'Me', exact: true }).click()

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T19.12 the résumé card is first on Me, with big buttons and a checklist', async ({ page }) => {
  await addQuick(page, 'Science fair')
  await me(page)
  const card = page.getByTestId('resume-card')
  await expect(card).toBeVisible()
  // First: nothing on the page sits above it.
  const cardTop = (await card.boundingBox())!.y
  expect((await page.getByTestId('profile-card').boundingBox())!.y).toBeGreaterThan(cardTop)
  expect((await page.getByTestId('me-list').boundingBox())!.y).toBeGreaterThan(cardTop)
  await expect(card.getByTestId('export-resume')).toBeVisible()
  await expect(page.getByTestId('checklist-progress')).toHaveText('0 of 5 done')
})

test('T19.12 each checklist line goes straight to where it is done, and progress counts up', async ({ page }) => {
  await addQuick(page, 'Science fair')
  await me(page)

  // Details: opens the block.
  await page.getByTestId('check-details').click()
  await expect(page.getByTestId('resume-fullName')).toBeVisible()
  await page.getByTestId('resume-fullName').fill('Ari Thapar')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('checklist-progress')).toHaveText('1 of 5 done')
  await expect(page.getByTestId('resume-card-name')).toHaveText('Ari Thapar')

  // Photo: the line is a label for the file picker, so choosing a file completes it.
  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 300, 300))
  await expect(page.getByTestId('checklist-progress')).toHaveText('2 of 5 done')

  // Achievements: goes to the Timeline with the add sheet open.
  await page.getByTestId('check-achievements').click()
  await expect(page.getByRole('dialog', { name: 'New achievement' })).toBeVisible()
  await page.getByRole('dialog', { name: 'New achievement' }).getByRole('button', { name: 'Close' }).click()

  // Goal: opens Settings.
  await me(page)
  await page.getByTestId('check-goal').click()
  await expect(page.getByRole('dialog', { name: /settings/i })).toBeVisible()
  await page.getByRole('dialog', { name: /settings/i }).getByRole('button', { name: 'Close' }).first().click()

  // Export: exports, and that line is done.
  await me(page)
  const download = page.waitForEvent('download')
  await page.getByTestId('check-export').click()
  await download
  await expect(page.getByTestId('check-export')).toHaveAttribute('data-done', 'true')
  await expect(page.getByTestId('checklist-progress')).toHaveText('3 of 5 done')
})

test('T19.12 the checklist disappears at 5 of 5', async ({ page }) => {
  for (const title of ['One', 'Two', 'Three', 'Four']) await addQuick(page, title)
  await addQuick(page, 'Five')
  await me(page)
  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 300, 300))
  await page.getByTestId('check-details').click()
  await page.getByTestId('resume-fullName').fill('Ari')
  await page.getByTestId('resume-save').click()
  await page.evaluate(async () => {
    const open = indexedDB.open('trophy-case')
    const db: IDBDatabase = await new Promise((res) => (open.onsuccess = () => res(open.result)))
    const tx = db.transaction('settings', 'readwrite')
    tx.objectStore('settings').put({ key: 'goal', value: 'MIT' })
    await new Promise((res) => (tx.oncomplete = res))
    db.close()
  })
  await page.reload()
  await me(page)
  const download = page.waitForEvent('download')
  await page.getByTestId('export-resume').click()
  await download
  await expect(page.getByTestId('checklist')).toHaveCount(0)
})

test('with no achievements the card is still there, with Export disabled', async ({ page }) => {
  await me(page)
  await expect(page.getByTestId('resume-card')).toBeVisible()
  await expect(page.getByTestId('export-resume')).toBeDisabled()
  await expect(page.getByTestId('check-export')).toBeDisabled()
})

test('T19.13 a new save shows "Added to your résumé. View it", edits do not, and it goes by itself', async ({ page }) => {
  await addQuick(page, 'Science fair')
  await expect(page.getByTestId('resume-nudge')).toContainText('Added to your résumé')
  await page.getByTestId('resume-nudge-view').click()
  await expect(page.getByTestId('resume-card')).toBeVisible()
  await expect(page.getByTestId('resume-nudge')).toHaveCount(0)

  // Editing does not nudge.
  await page.getByRole('tab', { name: 'Achievements', exact: true }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Title').fill('Science fair finals')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByTestId('resume-nudge')).toHaveCount(0)

  // A new one nudges again and fades without a tap.
  await addQuick(page, 'Swim meet', 'Sports')
  await expect(page.getByTestId('resume-nudge')).toBeVisible()
  await expect(page.getByTestId('resume-nudge')).toHaveCount(0, { timeout: 9000 })
})

test('T19.4 the what\'s-new card announces the résumé once', async ({ page }) => {
  await page.evaluate(async () => {
    const open = indexedDB.open('trophy-case')
    const db: IDBDatabase = await new Promise((res) => (open.onsuccess = () => res(open.result)))
    const tx = db.transaction('settings', 'readwrite')
    tx.objectStore('settings').put({ key: 'whatsNewSeen', value: 'an-older-list' })
    tx.objectStore('settings').put({ key: 'name', value: 'Ari' })
    await new Promise((res) => (tx.oncomplete = res))
    db.close()
  })
  await page.reload()
  await expect(page.getByTestId('hello-card')).toContainText('Your résumé')
  await page.getByTestId('hello-card').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByTestId('hello-card')).toBeHidden()
  await page.reload()
  await expect(page.getByTestId('hello-card')).toHaveCount(0)
})
