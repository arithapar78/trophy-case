import { expect, test } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp, photoFile } from './helpers/app'

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
})

test('the email hint says it is not saved yet, and goes after saving', async ({ page }) => {
  await signInForTest(page, 'hint')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('resume-details').locator('summary').click()
  await expect(page.getByTestId('resume-email-hint')).toContainText('Not saved yet')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()
  await expect(page.getByTestId('resume-email-hint')).toHaveCount(0)
})

test('with no achievements, the headshot and details still work, and only Export stays disabled', async ({ page }) => {
  await openFreshApp(page)
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('me-empty')).toBeVisible()
  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 400, 400))
  await expect(page.getByTestId('headshot-image')).toBeVisible()
  await page.getByTestId('resume-details').locator('summary').click()
  await page.getByTestId('resume-fullName').fill('Ari Thapar')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()
  await expect(page.getByTestId('export-resume')).toBeDisabled()
  await expect(page.getByTestId('resume-empty-note')).toContainText('Add an achievement first')
  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('headshot-image')).toBeVisible()
})
