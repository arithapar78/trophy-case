import { expect, test, type Page } from '@playwright/test'
import { openFreshApp } from './helpers/app'

// Phase 20, Feature 39 Part 2: courses, activities and the optional state.

async function addQuick(page: Page, title: string) {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: 'School', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

// Skip every question and finish, so the Helper home is open.
async function openHelperHome(page: Page) {
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  if (await page.getByTestId('helper-start').isVisible()) {
    await page.getByTestId('helper-start').click()
    for (let i = 0; i < 7; i++) await page.getByTestId('helper-skip').click()
    await page.getByTestId('helper-continue').click()
  }
  await expect(page.getByTestId('helper-more')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T20.19 saved achievements appear as activities; a tier is kept and the achievement is unchanged; a new one shows up', async ({ page }) => {
  await addQuick(page, 'Science olympiad')
  await openHelperHome(page)
  await page.getByTestId('helper-open-activities').click()

  const row = page.getByTestId('helper-activity').filter({ hasText: 'Science olympiad' })
  await expect(row).toContainText('counts as "took part"')
  await row.getByTestId('helper-activity-tier').selectOption('2')
  await row.getByTestId('helper-activity-impact').selectOption('award')
  await expect(row).not.toContainText('counts as "took part"')

  // It is still there after a reload.
  await page.reload()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-activities').click()
  await expect(page.getByTestId('helper-activity-tier')).toHaveValue('2')
  await expect(page.getByTestId('helper-activity-impact')).toHaveValue('award')

  // A newly saved achievement shows up without retyping.
  await page.getByTestId('helper-activities-done').click()
  await page.getByRole('tab', { name: 'Achievements' }).click()
  await addQuick(page, 'Volunteer shift')
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-activities').click()
  await expect(page.getByTestId('helper-activity')).toHaveCount(2)

  // The achievement itself is exactly as it was.
  await page.getByTestId('helper-activities-done').click()
  await page.getByRole('tab', { name: 'Achievements' }).click()
  await expect(page.getByTestId('achievement-card').filter({ hasText: 'Science olympiad' })).toHaveCount(1)
})

test('with nothing saved, activities says so', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-activities').click()
  await expect(page.getByTestId('helper-activities-empty')).toBeVisible()
})

test('courses: add an AP course with a score, edit it, refuse a bad one, remove it', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-courses').click()

  // A course with no name and no grade is refused with messages.
  await page.getByTestId('helper-course-save').click()
  await expect(page.getByRole('alert').first()).toBeVisible()
  await expect(page.getByTestId('helper-course')).toHaveCount(0)

  await page.getByTestId('helper-course-name').fill('AP Biology')
  await page.getByTestId('helper-course-grade-11').click()
  await page.getByTestId('helper-course-level-ap').click()
  await page.getByTestId('helper-course-apScore-4').click()
  await page.getByTestId('helper-course-save').click()
  const course = page.getByTestId('helper-course')
  await expect(course).toHaveCount(1)
  await expect(course).toContainText('11th grade · AP · AP score 4')

  // The score only shows for a course already taken.
  await course.getByRole('button').first().click()
  await page.getByTestId('helper-course-planned').check()
  await expect(page.getByTestId('helper-course-apScore')).toHaveCount(0)
  await page.getByTestId('helper-course-save').click()
  await expect(course).toContainText('planned')
  await expect(course).not.toContainText('AP score')

  await page.reload()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await page.getByTestId('helper-open-courses').click()
  await expect(page.getByTestId('helper-course')).toHaveCount(1)

  await page.getByRole('button', { name: 'Remove AP Biology' }).click()
  await expect(page.getByTestId('helper-course')).toHaveCount(0)
})

test('the optional state is saved, and only the state is asked', async ({ page }) => {
  await openHelperHome(page)
  await page.getByTestId('helper-open-context').click()
  await expect(page.getByTestId('helper-context')).toContainText('Totally optional')
  await expect(page.getByTestId('helper-context')).toContainText('do not ask about first-generation')
  await page.getByTestId('helper-stateLive').fill('Texas')
  await page.getByTestId('helper-context-save').click()
  await page.getByTestId('helper-open-context').click()
  await expect(page.getByTestId('helper-stateLive')).toHaveValue('Texas')
})
