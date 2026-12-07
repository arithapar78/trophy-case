import { expect, test, type Page } from '@playwright/test'
import { openFreshApp } from './helpers/app'

// Phase 20, Feature 39: the intake. The college list that follows it arrives
// in the next step, so these tests stop at the saved answers.

async function openHelper(page: Page) {
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  if (await popup.isVisible()) await popup.getByRole('button', { name: 'Try it free during beta' }).click()
}

const step = (page: Page) => page.getByTestId('helper-step-count')

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('T20.17 the intake: skip a screen, go back, finish, reload, edit one answer', async ({ page }) => {
  await openHelper(page)
  await page.getByTestId('helper-start').click()
  await expect(step(page)).toHaveText('Step 1 of 8')

  // Screen 1: graduation year gives a grade; a bad year is refused with a message.
  await page.getByTestId('helper-gradYear').fill('1999')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByRole('alert')).toContainText('Graduation year')
  await expect(step(page)).toHaveText('Step 1 of 8')
  await page.getByTestId('helper-gradYear').fill('2028')
  await expect(page.getByTestId('helper-grade-note')).toContainText('grade')
  await page.getByTestId('helper-country').fill('United States')
  await page.getByTestId('helper-continue').click()

  // Screen 2: skip. Screen 3: grades.
  await expect(step(page)).toHaveText('Step 2 of 8')
  await page.getByTestId('helper-skip').click()
  await expect(step(page)).toHaveText('Step 3 of 8')
  await page.getByTestId('helper-gpaScale-4.0').click()
  await page.getByTestId('helper-gpaUnweighted').fill('3.8')
  await page.getByTestId('helper-continue').click()

  // Screen 4: a SAT section out of range is refused; Back works; a good one goes on.
  await expect(step(page)).toHaveText('Step 4 of 8')
  await page.getByTestId('helper-back').click()
  await expect(step(page)).toHaveText('Step 3 of 8')
  await expect(page.getByTestId('helper-gpaUnweighted')).toHaveValue('3.8')
  await page.getByTestId('helper-continue').click()
  await page.getByTestId('helper-sat-status-taken').click()
  await page.getByTestId('helper-sat-math').fill('900')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByRole('alert')).toContainText('200 to 800')
  await expect(step(page)).toHaveText('Step 4 of 8')
  await page.getByTestId('helper-sat-math').fill('720')
  await page.getByTestId('helper-continue').click()

  // Screen 5: majors, up to three.
  await expect(step(page)).toHaveText('Step 5 of 8')
  for (const m of ['Biology', 'Art', 'Law']) {
    await page.getByTestId('helper-major-input').fill(m)
    await page.getByTestId('helper-major-add').click()
  }
  await expect(page.getByTestId('helper-majors')).toContainText('Law')
  await expect(page.getByTestId('helper-major-input')).toBeDisabled()
  await page.getByTestId('helper-continue').click()

  // Screens 6 and 7: skip; screen 8 is the review.
  await page.getByTestId('helper-skip').click()
  await page.getByTestId('helper-skip').click()
  await expect(step(page)).toHaveText('Step 8 of 8')
  await expect(page.getByTestId('helper-review')).toContainText('Graduating 2028')
  await expect(page.getByTestId('helper-review')).toContainText('GPA 3.8')
  await page.getByTestId('helper-continue').click()

  const home = page.getByTestId('helper-home')
  await expect(home).toContainText('Graduating 2028')
  await expect(home).toContainText('Biology, Art, Law')

  // Everything is still there after a reload.
  await page.reload()
  await openHelper(page)
  await expect(page.getByTestId('helper-home')).toContainText('GPA 3.8')

  // Edit one answer from Helper settings.
  await page.getByTestId('helper-edit-grades').click()
  await page.getByTestId('helper-gpaUnweighted').fill('3.9')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByTestId('helper-home')).toContainText('GPA 3.9')
  await expect(page.getByTestId('helper-home')).toContainText('Graduating 2028')
})

test('T20.17b the intake works one-handed at iPhone size: the buttons stay in reach', async ({ page }) => {
  await openHelper(page)
  await page.getByTestId('helper-start').click()
  for (const id of ['helper-continue', 'helper-skip']) {
    const box = await page.getByTestId(id).boundingBox()
    expect(box).not.toBeNull()
    expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  }
})

test('T20.14b Delete everything empties the Helper', async ({ page }) => {
  // The button is only on when something is saved, so save one achievement first.
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill('Debate trophy')
  await sheet.getByRole('button', { name: 'School', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()

  await openHelper(page)
  await page.getByTestId('helper-start').click()
  await page.getByTestId('helper-gradYear').fill('2028')
  await page.getByTestId('helper-continue').click()
  // Screens 2 to 7 are skipped; screen 8 is the review.
  for (let i = 0; i < 6; i++) await page.getByTestId('helper-skip').click()
  await expect(step(page)).toHaveText('Step 8 of 8')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByTestId('helper-home')).toContainText('Graduating 2028')

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Delete everything' }).click()
  await settings.getByLabel('Type DELETE to confirm').fill('DELETE')
  await settings.getByRole('button', { name: 'Delete everything' }).click()
  await settings.getByRole('button', { name: 'Done' }).click()

  await page.getByRole('tab', { name: 'Helper' }).click()
  await expect(page.getByTestId('helper-start')).toBeVisible()
})

test('T20.22 a child under 13 sees that the Helper is for 13 and over', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByTestId('add-child').click()
  await page.getByLabel("Child's first name").fill('Maya')
  await page.getByLabel("Child's birth month").selectOption('3')
  await page.getByLabel("Child's birth year").selectOption('2018')
  await page.getByTestId('add-child-save').click()
  await page.getByTestId('switch-Maya').click()
  await expect(page.getByTestId('case-label')).toHaveText(/Maya's case/)

  await openHelper(page)
  await expect(page.getByTestId('helper-too-young')).toContainText('High School Helper is for 13 and over.')
  await expect(page.getByTestId('helper-start')).toHaveCount(0)
})

test('T20.9b English test and PSAT scores are range-checked on screen', async ({ page }) => {
  await openHelper(page)
  await page.getByTestId('helper-start').click()
  for (let i = 0; i < 3; i++) await page.getByTestId('helper-skip').click()
  await expect(step(page)).toHaveText('Step 4 of 8')

  await page.getByTestId('helper-psat-status-taken').click()
  await page.getByTestId('helper-psat-total').fill('1600')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByRole('alert')).toContainText('PSAT/NMSQT total')
  await page.getByTestId('helper-psat-total').fill('1200')

  await page.getByText('International students (optional)').click()
  await page.getByTestId('helper-englishTest-kind-ielts').click()
  await page.getByTestId('helper-englishTest-score').fill('9.5')
  await page.getByTestId('helper-continue').click()
  await expect(page.getByRole('alert')).toContainText('IELTS')
  await page.getByTestId('helper-englishTest-score').fill('7.5')
  await page.getByTestId('helper-continue').click()
  await expect(step(page)).toHaveText('Step 5 of 8')
})
