import { expect, test, type Page } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp } from './helpers/app'

// Phase 20, step (f): what to do next, tests and study plan, AP planning,
// essay help, and the college list explanation. MOCK mode: no key, no real AI.

async function openHelperHome(page: Page) {
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await page.getByTestId('helper-start').click()
  for (let i = 0; i < 7; i++) await page.getByTestId('helper-skip').click()
  await page.getByTestId('helper-continue').click()
  await expect(page.getByTestId('helper-tools')).toBeVisible()
}

async function addScores(page: Page) {
  await page.getByTestId('helper-edit-grades').click()
  await page.getByTestId('helper-gpaScale-4.0').click()
  await page.getByTestId('helper-gpaUnweighted').fill('3.8')
  await page.getByTestId('helper-continue').click()
  await page.getByTestId('helper-edit-tests').click()
  await page.getByTestId('helper-sat-status-taken').click()
  await page.getByTestId('helper-sat-math').fill('720')
  await page.getByTestId('helper-sat-readingWriting').fill('700')
  await page.getByTestId('helper-continue').click()
}

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T20.23 What to do next shows at most three moves and a timeline by grade', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-next').click()
  await expect(page.getByTestId('tip').first()).toBeVisible()
  const count = await page.getByTestId('tip').count()
  expect(count).toBeGreaterThan(0)
  expect(count).toBeLessThanOrEqual(3)
  await expect(page.getByTestId('timeline-items').getByRole('listitem').first()).toBeVisible()
  await page.getByTestId('timeline-grade-9').click()
  await expect(page.getByTestId('timeline-items')).toContainText('Settle in')
  await expect(page.getByTestId('timeline')).toContainText('check each school')
  await page.getByTestId('next-back').click()
  await expect(page.getByTestId('helper-tools')).toBeVisible()
})

test('T20.24 Tests: every line has a source, a past date is gone, and the study plan follows the date', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-tests').click()
  const facts = page.getByTestId('test-fact')
  expect(await facts.count()).toBeGreaterThan(5)
  await expect(page.getByTestId('tests-sat').getByRole('link').first()).toHaveAttribute('href', /collegeboard\.org/)
  await expect(page.getByTestId('tests-act').getByRole('link').first()).toHaveAttribute('href', /act\.org/)
  await expect(page.getByTestId('helper-tests')).not.toContainText('Desmos')
  // A date before today is never listed (5 Dec 2026 had passed when this was written).
  await expect(page.getByTestId('dates-sat')).not.toContainText('Oct 3, 2026')

  const select = page.getByTestId('study-date')
  const options = await select.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value).filter(Boolean))
  expect(options.length).toBeGreaterThan(0)
  await select.selectOption(options[options.length - 1])
  await expect(page.getByTestId('study-summary')).toContainText('full practice test')
  const longWeeks = await page.getByTestId('study-week').count()
  await select.selectOption(options[0])
  const shortWeeks = await page.getByTestId('study-week').count()
  expect(longWeeks).toBeGreaterThan(shortWeeks)
})

test('T20.25 AP planning lists the APs for the chosen major and counts your courses', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-edit-interests').click()
  await page.getByTestId('helper-major-input').fill('Biology')
  await page.getByTestId('helper-major-add').click()
  await page.getByTestId('helper-continue').click()
  await page.getByTestId('helper-open-ap').click()
  await expect(page.getByTestId('ap-group').first()).toContainText('For Biology')
  await expect(page.getByTestId('ap-group').first()).toContainText('AP Chemistry')
  await expect(page.getByTestId('ap-counts')).toContainText('0 AP courses taken')
  await expect(page.getByTestId('helper-ap')).toContainText('Your school may not offer every course')
})

test('T20.21 Essay help: signed out makes no AI request; signed in gets labelled feedback with no score', async ({ page }) => {
  const aiRequests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/scout')) aiRequests.push(r.method())
  })
  await openHelperHome(page)
  await page.getByTestId('helper-open-essay').click()
  await page.getByTestId('essay-text').fill('The summer I learned to fix bicycles.')
  await page.getByTestId('essay-send').click()
  await expect(page.getByTestId('essay-error')).toContainText('Sign in')
  expect(aiRequests).toHaveLength(0)

  // Signing in reloads the app, so open the screen again.
  await signInForTest(page, 'essay')
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-essay').click()
  await page.getByTestId('essay-text').fill('The summer I learned to fix bicycles.')
  await page.getByTestId('essay-send').click()
  const feedback = page.getByTestId('essay-feedback')
  await expect(feedback).toContainText('MOCK')
  await expect(feedback).not.toContainText(/\d+\s*\/\s*10/)
  expect(aiRequests).toEqual(['POST'])
})

test('T20.26 The list explanation: plain sentences when signed out, labelled MOCK when signed in', async ({ page }) => {
  const aiRequests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/summary')) aiRequests.push(r.method())
  })
  await openHelperHome(page)
  await addScores(page)
  await page.getByTestId('helper-open-colleges').click()
  await page.getByTestId('explain-button').click()
  await expect(page.getByTestId('explain-note')).toContainText('Sign in')
  await expect(page.getByTestId('explain-item').first()).toContainText('This estimate used')
  expect(aiRequests).toHaveLength(0)

  await signInForTest(page, 'explain')
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-colleges').click()
  await page.getByTestId('explain-button').click()
  await expect(page.getByTestId('explain-result')).toContainText('Sample text')
  await expect(page.getByTestId('explain-result')).toContainText('MOCK')
  expect(aiRequests).toEqual(['POST'])
})
