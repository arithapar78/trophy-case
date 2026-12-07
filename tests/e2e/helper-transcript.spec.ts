import { expect, test, type Page } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp, photoFile } from './helpers/app'

// Phase 20, Feature 39.9: reading a transcript. MOCK mode: no key, no real AI.

async function openCourses(page: Page) {
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await page.getByTestId('helper-start').click()
  for (let i = 0; i < 7; i++) await page.getByTestId('helper-skip').click()
  await page.getByTestId('helper-continue').click()
  await page.getByTestId('helper-open-courses').click()
}

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T20.18 a transcript is read into a card; nothing is saved until Save; an unticked course is left out', async ({ page }) => {
  await signInForTest(page, 'transcript')
  await openCourses(page)

  const aiRequests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/read-photo')) aiRequests.push(r.method())
  })

  // The warning comes first and says what is sent. Nothing has been sent yet.
  await page.getByTestId('helper-transcript-start').click()
  await expect(page.getByTestId('helper-transcript-warning')).toContainText('sent to Anthropic')
  await expect(page.getByTestId('helper-transcript-warning')).toContainText('Tip: cover or crop out your name and student ID before you take the photo.')
  expect(aiRequests).toHaveLength(0)

  const chooser = page.waitForEvent('filechooser')
  await page.getByTestId('helper-transcript-agree').click()
  await (await chooser).setFiles(photoFile('transcript.png'))

  const card = page.getByTestId('helper-transcript-card')
  await expect(card).toContainText('MOCK courses')
  const rows = page.getByTestId('helper-transcript-row')
  await expect(rows).toHaveCount(3)
  expect(aiRequests).toEqual(['POST'])
  // Nothing is saved while the card is open.
  await page.getByTestId('helper-transcript-discard').click()
  await expect(page.getByTestId('helper-course')).toHaveCount(0)

  // Do it again (the warning is not repeated), untick one, and save.
  const chooser2 = page.waitForEvent('filechooser')
  await page.getByTestId('helper-transcript-start').click()
  await (await chooser2).setFiles(photoFile('transcript.png'))
  await expect(rows).toHaveCount(3)
  await rows.nth(2).getByRole('checkbox').uncheck()
  await page.getByTestId('helper-transcript-save').click()
  await expect(page.getByTestId('helper-course')).toHaveCount(2)
  await expect(page.getByTestId('helper-course-list')).toContainText('MOCK: AP Biology')
  await expect(page.getByTestId('helper-course-list')).not.toContainText('English 9')
})

test('signed out, the transcript button asks to sign in and sends nothing', async ({ page }) => {
  const aiRequests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/read-photo')) aiRequests.push(r.method())
  })
  await openCourses(page)
  await expect(page.getByTestId('helper-transcript-signin')).toBeVisible()
  await expect(page.getByTestId('helper-transcript-start')).toHaveCount(0)
  expect(aiRequests).toHaveLength(0)
})
