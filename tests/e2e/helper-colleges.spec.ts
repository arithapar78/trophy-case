import { expect, test, type Page } from '@playwright/test'
import { openFreshApp } from './helpers/app'

// Phase 20, Feature 40: the college list.

async function openHelperHome(page: Page) {
  const popup = page.getByTestId('plan-popup')
  // After Delete everything the welcome screen and the popup open on load and cover the tab bar.
  const welcome = page.getByRole('button', { name: "Let's go" })
  if (await welcome.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) await welcome.click()
  const opened = await popup.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)
  if (opened) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await page.getByRole('tab', { name: 'Helper' }).click()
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

test('T20.20b Delete everything clears the saved college list and the Helper answers', async ({ page }) => {
  // Delete everything is only on when an achievement exists.
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill('Debate trophy')
  await sheet.getByRole('button', { name: 'School', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()

  await openHelperHome(page)
  await page.getByTestId('helper-open-colleges').click()
  await page.getByTestId('college-search').fill('Emory University')
  await page.getByTestId('college-results').getByTestId('college-card').first().getByTestId('college-save').click()
  await expect(page.getByTestId('saved-list')).toContainText('Emory University')

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Delete everything' }).click()
  await settings.getByLabel('Type DELETE to confirm').fill('DELETE')
  await settings.getByRole('button', { name: 'Delete everything' }).click()
  await settings.getByRole('button', { name: 'Done' }).click()

  // The college screen was open behind Settings: its saved list empties at once.
  // Delete everything also forgets that the plan popup was seen, so it may open.
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await expect(page.getByTestId('saved-list')).toHaveCount(0)
  await page.getByTestId('colleges-back').first().click()
  await expect(page.getByTestId('helper-start')).toBeVisible()

  // Still empty after a reload, even once the questions are skipped.
  await page.reload()
  await openHelperHome(page)
  await page.getByTestId('helper-open-colleges').click()
  await expect(page.getByTestId('saved-list')).toHaveCount(0)
})
