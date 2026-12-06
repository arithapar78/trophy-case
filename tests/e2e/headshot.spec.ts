import { expect, test, type Page } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp, photoFile } from './helpers/app'

async function addQuick(page: Page, title: string, category: string) {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: category, exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'Science fair', 'School')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
})

test('T18.7 upload a headshot, see it, keep it after a reload, remove it after confirming', async ({ page }) => {
  await expect(page.getByTestId('headshot-placeholder')).toBeVisible()
  await expect(page.getByTestId('headshot-pick')).toHaveText('Add photo')

  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 800, 500))
  await expect(page.getByTestId('headshot-image')).toBeVisible()
  await expect(page.getByTestId('headshot-pick')).toHaveText('Change')

  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('headshot-image')).toBeVisible()

  // Remove asks first. "Keep it" changes nothing.
  await page.getByTestId('headshot-remove').click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByTestId('headshot-image')).toBeVisible()

  await page.getByTestId('headshot-remove').click()
  await page.getByTestId('headshot-remove-confirm').click()
  await expect(page.getByTestId('headshot-placeholder')).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('headshot-placeholder')).toBeVisible()
})

test('a file that is not a picture is refused with a friendly message', async ({ page }) => {
  await page.getByTestId('headshot-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await expect(page.getByTestId('headshot-error')).toContainText("isn't a photo")
  await expect(page.getByTestId('headshot-placeholder')).toBeVisible()
})

test('Save as image still works with a headshot, and uploads nothing', async ({ page }) => {
  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 400, 400))
  await expect(page.getByTestId('headshot-image')).toBeVisible()
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET') requests.push(r.url())
  })
  const download = page.waitForEvent('download')
  await page.getByTestId('save-image').click()
  expect((await download).suggestedFilename()).toMatch(/\.png$/)
  expect(requests).toEqual([])
})

test('T18.8 résumé details are saved, kept after a reload, and a bad email is refused', async ({ page }) => {
  await page.getByTestId('resume-details').locator('summary').click()
  await page.getByTestId('resume-fullName').fill('José Muñoz')
  await page.getByTestId('resume-email').fill('nope')
  await page.getByTestId('resume-save').click()
  await expect(page.getByRole('alert').filter({ hasText: 'email' })).toBeVisible()

  await page.getByTestId('resume-email').fill('jose@example.com')
  await page.getByTestId('resume-gradYear').fill('2028')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()

  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('resume-details').locator('summary').click()
  await expect(page.getByTestId('resume-fullName')).toHaveValue('José Muñoz')
  await expect(page.getByTestId('resume-email')).toHaveValue('jose@example.com')
  await expect(page.getByTestId('resume-gradYear')).toHaveValue('2028')
})

test('the email is prefilled from the signed-in account', async ({ page }) => {
  await signInForTest(page, 'resume')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('resume-details').locator('summary').click()
  await expect(page.getByTestId('resume-email')).toHaveValue(/^resume-.*@example\.com$/)
})
