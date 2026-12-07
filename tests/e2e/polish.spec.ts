import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp } from './helpers/app'

async function addQuick(page: Page, title: string, category: string) {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: category, exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

async function creditsUsed(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const token = localStorage.getItem('trophy-case.session')
    const res = await fetch('/api/me', { headers: { authorization: `Bearer ${token}` } })
    return ((await res.json()) as { credits: { used: number } }).credits.used
  })
}

async function setUp(page: Page) {
  await openFreshApp(page)
  await signInForTest(page, 'polish')
  await addQuick(page, 'Scratch Summer Program', 'School')
  await addQuick(page, 'scratch summer program', 'School')
  await addQuick(page, 'Debate Nationals', 'Other')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('resume-details').locator('summary').click()
  await page.getByTestId('resume-fullName').fill('Ari Thapar')
  await page.getByTestId('resume-save').click()
  await expect(page.getByTestId('resume-saved')).toBeVisible()
}

test('T19.11 Polish shows before and after, one line can be undone, Cancel exports nothing, confirming exports and keeps it', async ({ page }) => {
  await setUp(page)
  const before = await creditsUsed(page)

  await page.getByTestId('resume-polish').click()
  await expect(page.getByTestId('polish-review')).toBeVisible()
  await expect(page.getByTestId('polish-review')).toContainText('MOCK polish')
  // The two Scratch entries became one, plus Debate: two rows.
  const rows = page.getByTestId('polish-entry')
  await expect(rows).toHaveCount(2)
  const scratch = rows.filter({ hasText: 'Scratch' })
  const debate = rows.filter({ hasText: 'Debate' })
  await expect(scratch).toContainText('2 entries merged into one')
  await expect(scratch.getByTestId('polish-before')).toContainText(/scratch summer program/i)
  await expect(scratch.getByTestId('polish-after')).toContainText('MOCK polish')
  expect(await creditsUsed(page)).toBe(before + 3)

  // Cancel: nothing exported, nothing kept.
  let downloaded = false
  page.on('download', () => (downloaded = true))
  await page.getByTestId('polish-cancel').click()
  await expect(page.getByTestId('polish-review')).toBeHidden()
  await expect(page.getByTestId('polish-status')).toHaveCount(0)
  expect(downloaded).toBe(false)

  // Run again, undo just the second line, confirm.
  await page.getByTestId('resume-polish').click()
  await expect(rows).toHaveCount(2)
  await debate.getByTestId('polish-undo').click()
  await expect(debate).toContainText('Using the original instead')
  await expect(scratch).toContainText('After')
  await expect(page.getByTestId('polish-confirm')).toContainText('2 kept') // the first entry and the summary
  const download = page.waitForEvent('download')
  await page.getByTestId('polish-confirm').click()
  expect(readFileSync(await (await download).path()).subarray(0, 4).toString()).toBe('%PDF')

  // Kept on the device, and the achievements themselves are untouched.
  await page.reload()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('polish-status')).toContainText('Polished')
  await page.getByRole('tab', { name: 'Achievements', exact: true }).click()
  await expect(page.getByText('MOCK polish')).toHaveCount(0)

  // Exporting again costs nothing. (Two runs were made above: 6 credits.)
  const afterRuns = await creditsUsed(page)
  expect(afterRuns).toBe(before + 6)
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  const again = page.waitForEvent('download')
  await page.getByTestId('export-resume').click()
  await again
  expect(await creditsUsed(page)).toBe(afterRuns)
})

test('lines the AI left alone are clearly marked "Not polished", and can be edited from the review screen', async ({ page }) => {
  await setUp(page)
  // The AI answers for the Scratch entries only; Debate Nationals gets nothing safe.
  await page.route('**/api/summary', async (route) => {
    const response = await route.fetch()
    const json = (await response.json()) as { polish: { entries: { sourceIds: string[]; title: string }[] } }
    json.polish.entries = json.polish.entries.filter((e) => !/debate/i.test(e.title))
    await route.fulfill({ response, json })
  })
  await page.getByTestId('resume-polish').click()
  await expect(page.getByTestId('polish-review')).toBeVisible()

  await expect(page.getByTestId('polish-entry')).toHaveCount(1)
  const kept = page.getByTestId('polish-kept')
  await expect(kept).toHaveCount(1)
  await expect(page.getByTestId('polish-kept-section')).toContainText('Not polished, kept as you wrote it (1)')
  await expect(kept).toContainText('Debate Nationals')
  await expect(kept).toContainText('Not polished')

  // Edit opens the achievement on top of the review, which stays where it was.
  await kept.getByTestId('polish-kept-edit').click()
  const sheet = page.getByRole('dialog', { name: 'Edit achievement' })
  await expect(sheet).toBeVisible()
  await sheet.getByLabel('Title').fill('Debate Nationals Finals')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByTestId('polish-review')).toBeVisible()
  await expect(page.getByTestId('polish-kept-text')).toContainText('Debate Nationals Finals')

  // Confirming keeps only the polished entry; the other line is never stored.
  await page.getByTestId('polish-confirm').click()
  await expect(page.getByTestId('polish-status')).toContainText('Polished')
  await expect(page.getByTestId('polish-changed')).toHaveCount(0)
})

test('an achievement edited after polishing is marked "changed since polish"', async ({ page }) => {
  await setUp(page)
  await page.getByTestId('resume-polish').click()
  await page.getByTestId('polish-confirm').click()
  await expect(page.getByTestId('polish-status')).toBeVisible()
  await expect(page.getByTestId('polish-changed')).toHaveCount(0)

  await page.getByRole('tab', { name: 'Achievements', exact: true }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Title').fill('Debate Nationals Finals')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('polish-changed')).toContainText('1 changed since polish')

  await page.getByTestId('resume-polish-clear').click()
  await expect(page.getByTestId('polish-status')).toHaveCount(0)
})

test('T19.15 signed out: no polish button, a sign-in note, and export still works', async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'Science fair', 'School')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('resume-polish')).toHaveCount(0)
  await expect(page.getByTestId('resume-polish-signin')).toContainText('Sign in to polish with AI')
  const download = page.waitForEvent('download')
  await page.getByTestId('export-resume').click()
  await page.getByTestId('resume-export-anyway').click()
  await download
})
