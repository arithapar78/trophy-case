import { expect, test } from '@playwright/test'
import { openFreshApp } from './helpers/app'

// Phase 20, Feature 37: the plan popup. UI only: nothing is charged.

test('T20.3 the popup shows once, lists what is included, says free in beta, and charges nothing', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(`${r.method()} ${new URL(r.url()).pathname}`))

  await openFreshApp(page)
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  await expect(popup).toBeVisible()
  await expect(popup.getByTestId('plan-price')).toHaveText('$20/month')
  await expect(popup.getByTestId('plan-beta-note')).toContainText("You won't be charged")
  await expect(popup.getByTestId('plan-included')).toContainText('High School Helper')
  await expect(popup.getByTestId('plan-included')).toContainText('Scout')
  await expect(popup.getByTestId('plan-included')).not.toContainText('mentor')
  await expect(popup.getByTestId('plan-coming-soon')).toContainText('mentors')
  await expect(popup.getByText('Coming soon')).toBeVisible()

  await popup.getByRole('button', { name: 'Try it free during beta' }).click()
  await expect(popup).toBeHidden()
  await expect(page.getByTestId('helper-open')).toBeVisible()

  // Seen once: it does not come back on the next visit or after a reload.
  await page.getByRole('tab', { name: 'Achievements' }).click()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await expect(popup).toBeHidden()
  await page.reload()
  await page.getByRole('tab', { name: 'Helper' }).click()
  await expect(popup).toBeHidden()

  // But it can be reopened, and the X lets the user in too.
  await page.getByRole('button', { name: 'About the plan' }).click()
  await expect(popup).toBeVisible()
  await popup.getByTestId('close-button').click()
  await expect(popup).toBeHidden()

  // No payment traffic at all.
  expect(requests.filter((r) => r.includes('/api/stripe') || r.startsWith('POST /api/me'))).toEqual([])
})

test('T20.4 with the paywall switch on, Subscribe is disabled and the Helper stays closed', async ({ page }) => {
  await page.route('**/api/config', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    await route.fulfill({ response: res, json: { ...body, helperPaywall: { enabled: true } } })
  })
  await openFreshApp(page)
  await page.getByRole('tab', { name: 'Helper' }).click()
  const popup = page.getByTestId('plan-popup')
  await expect(popup.getByRole('button', { name: 'Subscribe' })).toBeDisabled()
  await expect(popup.getByTestId('plan-billing-off')).toBeVisible()
  await expect(popup.getByRole('button', { name: 'Try it free during beta' })).toHaveCount(0)
  await popup.getByTestId('close-button').click()
  await expect(page.getByTestId('helper-locked')).toBeVisible()
  await expect(page.getByTestId('helper-open')).toHaveCount(0)
})
