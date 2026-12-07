import { expect, test, type Page } from '@playwright/test'
import { openFreshApp } from './helpers/app'

// Phase 20, Feature 40: the college list.

async function openHelperHome(page: Page) {
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await page.getByTestId('helper-start').click()
  for (let i = 0; i < 7; i++) await page.getByTestId('helper-skip').click()
  await page.getByTestId('helper-continue').click()
  await expect(page.getByTestId('helper-more')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T20.20 with no scores the list asks for one; with scores it sorts into tiers, shows sources and keeps a saved school', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-colleges').click()
  await expect(page.getByTestId('estimate-note')).toContainText('an estimate, not a prediction')
  await expect(page.getByTestId('needs-numbers')).toBeVisible()
  await page.getByTestId('colleges-back').first().click()

  // Add a GPA and SAT sections from Helper settings.
  await page.getByTestId('helper-edit-grades').click()
  await page.getByTestId('helper-gpaScale-4.0').click()
  await page.getByTestId('helper-gpaUnweighted').fill('3.8')
  await page.getByTestId('helper-continue').click()
  await page.getByTestId('helper-edit-tests').click()
  await page.getByTestId('helper-sat-status-taken').click()
  await page.getByTestId('helper-sat-math').fill('720')
  await page.getByTestId('helper-sat-readingWriting').fill('700')
  await page.getByTestId('helper-continue').click()

  await page.getByTestId('helper-open-colleges').click()
  await expect(page.getByTestId('needs-numbers')).toBeHidden()
  await expect(page.getByTestId('tier-reach')).toBeVisible()
  await expect(page.getByTestId('tier-target')).toBeVisible()
  await expect(page.getByTestId('tier-safety')).toBeVisible()

  // A range, never a precise number; sources are shown.
  const first = page.getByTestId('suggested').getByTestId('college-card').first()
  await expect(first.getByTestId('college-range')).toHaveText(/^(under \d+%|over \d+%|about \d+ to \d+%)$/)
  await expect(first.getByTestId('college-used')).toContainText('College Scorecard')
  await expect(page.getByTestId('data-note')).toContainText('check the school')

  // Search, save, and see it in the saved list after a reload.
  await page.getByTestId('college-search').fill('Emory University')
  const gt = page.getByTestId('college-results').getByTestId('college-card').first()
  await expect(gt).toContainText('Emory University')
  await expect(gt.getByTestId('college-used')).toContainText('Common Data Set')
  await gt.getByTestId('college-save').click()
  await expect(page.getByTestId('saved-list')).toContainText('Emory University')
  await page.reload()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-colleges').click()
  await expect(page.getByTestId('saved-list')).toContainText('Emory University')
})
