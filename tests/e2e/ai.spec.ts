import { expect, test } from '@playwright/test'
import { signInForTest, spendAiUses } from './helpers/account'
import { openFreshApp, photoFile } from './helpers/app'
import { OPEN_CEILING } from '../../server/usage'

test.beforeEach(async ({ page }) => {
  await openFreshApp(page)
  await signInForTest(page, 'ai')
})

test('with AI off, choosing a photo makes no request to the AI function', async ({ page }) => {
  const aiRequests: string[] = []
  page.on('request', (req) => {
    if (/\/api\/(read-photo|rank|recommend)/.test(req.url())) aiRequests.push(req.url())
  })

  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await expect(sheet.getByRole('button', { name: 'Let AI fill this in' })).toBeVisible()
  // Phase 7: no counter anywhere. The panel explains what is sent instead.
  await expect(sheet.getByTestId('ai-panel')).toContainText('not stored there')
  await expect(sheet.getByTestId('ai-panel')).not.toContainText('uses left')
  await sheet.getByLabel('Title').fill('Done by hand')
  await sheet.getByRole('button', { name: 'Arts', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()

  expect(aiRequests).toEqual([])
})

test('tapping the button fills a MOCK draft and says so', async ({ page }) => {
  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByRole('button', { name: 'Let AI fill this in' }).click()

  await expect(sheet.getByTestId('ai-panel')).toContainText('MOCK draft')
  await expect(sheet.getByLabel('Title')).toHaveValue(/^MOCK/)
  await expect(sheet.getByRole('button', { name: 'School', exact: true })).toHaveAttribute('aria-pressed', 'true')

  // The draft is editable and saves like anything else.
  await sheet.getByLabel('Title').fill('Edited after AI')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('achievement-card')).toContainText('Edited after AI')

  // Phase 7: the server still counts, but Settings shows no number at all.
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByTestId('account-section')).toBeVisible()
  await expect(page.getByTestId('ai-usage')).toHaveCount(0)
})

test('the Settings switch makes AI run as soon as a photo is chosen', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Always let AI read my photos' }).check()
  await page.getByRole('button', { name: 'Done' }).click()

  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await expect(sheet.getByTestId('ai-panel')).toContainText('MOCK draft')
  await expect(sheet.getByLabel('Title')).toHaveValue(/^MOCK/)
})

test('at the safety ceiling the button is disabled but saving by hand still works', async ({ page }) => {
  // Spend the whole ceiling against the real server counter, then reload so
  // the app shows what the server sends back. A person would never get here;
  // this proves the circuit breaker works and stays polite when it trips.
  await spendAiUses(page, OPEN_CEILING)
  await page.reload()
  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await expect(sheet.getByRole('button', { name: 'Let AI fill this in' })).toBeDisabled()
  // The message says when it clears and never mentions paying.
  await expect(sheet.getByTestId('ai-panel')).toContainText('back in')
  await expect(sheet.getByTestId('ai-panel')).not.toContainText(/upgrade|pro|pay/i)

  await sheet.getByLabel('Title').fill('Still works')
  await sheet.getByRole('button', { name: 'Other', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('achievement-card')).toContainText('Still works')
})

test('a signed-in request straight to the function without a photo is refused', async ({ page }) => {
  const body = await page.evaluate(async () => {
    const token = localStorage.getItem('trophy-case.session')
    const res = await fetch('/api/read-photo', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ today: '2026-09-21' }),
    })
    return { status: res.status, json: await res.json() }
  })
  expect(body.status).toBe(400)
  expect(body.json).toMatchObject({ ok: false, message: 'No photo was sent.' })
})

test('a request with no sign-in is refused before the AI runs', async ({ request }) => {
  const res = await request.post('/api/read-photo', { data: { today: '2026-09-21' } })
  expect(res.status()).toBe(401)
  expect(await res.json()).toMatchObject({ ok: false, code: 'signin' })
})

test('no date on the photo: the date stays empty, is highlighted, and Save waits for one', async ({ page }) => {
  // The AI answers, but the photo shows no readable date.
  await page.route('**/api/read-photo', async (route) => {
    const response = await route.fetch()
    const json = (await response.json()) as { draft: { date: string } }
    json.draft.date = ''
    await route.fulfill({ response, json })
  })
  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByRole('button', { name: 'Let AI fill this in' }).click()
  await expect(sheet.getByLabel('Title')).toHaveValue(/^MOCK/)

  await expect(sheet.getByLabel('Date')).toHaveValue('')
  await expect(sheet.getByTestId('date-missing')).toHaveText('Date not found on the photo. When was this?')
  const save = sheet.getByRole('button', { name: 'Pick a date to save' })
  await expect(save).toBeDisabled()

  // Picking a date clears the warning and lets it save, with that date.
  await sheet.getByLabel('Date').fill('2026-05-10')
  await expect(sheet.getByTestId('date-missing')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByTestId('achievement-card')).toContainText('May 10, 2026')
})

test('a photo that does show a date fills it in with no warning', async ({ page }) => {
  await page.getByTestId('camera-input').setInputFiles(photoFile())
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByRole('button', { name: 'Let AI fill this in' }).click()
  await expect(sheet.getByLabel('Title')).toHaveValue(/^MOCK/)
  await expect(sheet.getByLabel('Date')).not.toHaveValue('')
  await expect(sheet.getByTestId('date-missing')).toHaveCount(0)
})
