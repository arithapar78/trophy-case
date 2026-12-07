import { expect, test } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp, openRanked } from './helpers/app'

// Phase 20, Feature 36: four tabs, with Ranked moved inside Scout.

test('T20.1 four tabs fit on a phone, Helper has a Beta badge, Scout has Chat and Ranked', async ({ page }) => {
  await openFreshApp(page)
  const tabs = page.getByRole('tablist', { name: 'View' }).getByRole('tab')
  await expect(tabs).toHaveCount(4)
  await expect(tabs.nth(0)).toHaveText('Achievements')
  await expect(tabs.nth(1)).toHaveText('Scout')
  await expect(tabs.nth(2)).toHaveText('Me')
  await expect(tabs.nth(3)).toContainText('Helper')
  await expect(tabs.nth(3)).toContainText('Beta')
  // None of the four is cut off: each one's text fits inside its own button.
  for (let i = 0; i < 4; i++) {
    const fits = await tabs.nth(i).evaluate((el) => el.scrollWidth <= el.clientWidth)
    expect(fits, `tab ${i} is cut off`).toBe(true)
  }
  // Ranked is no longer a tab of its own.
  await expect(page.getByRole('tab', { name: 'Ranked' })).toHaveCount(0)

  await page.getByRole('tab', { name: 'Scout', exact: true }).click()
  const group = page.getByRole('group', { name: 'Scout view' })
  await expect(group.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-pressed', 'true')
  await expect(group.getByRole('button', { name: 'Ranked' })).toBeVisible()

  await page.getByRole('tab', { name: 'Helper' }).click()
  await expect(page.getByRole('heading', { name: 'High School Helper (beta)' })).toBeVisible()
})

test('T20.2 switching to Ranked and back keeps the Scout draft and conversation', async ({ page }) => {
  await openFreshApp(page)
  await signInForTest(page, 'nav')
  await page.getByRole('tab', { name: 'Scout', exact: true }).click()
  const box = page.getByRole('textbox')
  await box.fill('what should I put first?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByTestId('scout-view')).toContainText('MOCK')
  await box.fill('an unsent draft')

  await openRanked(page)
  await expect(page.getByText('Set a goal first')).toBeVisible()
  await page.getByRole('group', { name: 'Scout view' }).getByRole('button', { name: 'Chat' }).click()
  await expect(box).toHaveValue('an unsent draft')
  await expect(page.getByTestId('scout-view')).toContainText('what should I put first?')
})
