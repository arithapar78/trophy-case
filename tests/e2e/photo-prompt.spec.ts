import { expect, test, type Page } from '@playwright/test'
import { signInForTest } from './helpers/account'
import { openFreshApp, photoFile } from './helpers/app'

async function addQuick(page: Page, title: string) {
  await page.getByRole('button', { name: 'Add without a photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'New achievement' })
  await sheet.getByLabel('Title').fill(title)
  await sheet.getByRole('button', { name: 'School', exact: true }).click()
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(sheet).toBeHidden()
}

test('T19.14 not shown when signed out', async ({ page }) => {
  await openFreshApp(page)
  await expect(page.getByTestId('photo-prompt')).toBeHidden()
})

test('T19.14 asked once after sign-in, once more after 3 saves, then never', async ({ page }) => {
  await openFreshApp(page)
  await signInForTest(page, 'photoask')
  const prompt = page.getByTestId('photo-prompt')
  await expect(prompt).toBeVisible()
  await expect(prompt).toContainText('Add a profile photo?')

  // Maybe later hides it, and it stays hidden across a reload.
  await page.getByTestId('photo-prompt-later').click()
  await expect(prompt).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  await expect(prompt).toBeHidden()

  // Two saves is not enough; the third brings it back.
  await addQuick(page, 'One')
  await addQuick(page, 'Two')
  await expect(prompt).toBeHidden()
  await addQuick(page, 'Three')
  await expect(prompt).toBeVisible()

  // The second "Maybe later" is the last ask.
  await page.getByTestId('photo-prompt-later').click()
  await expect(prompt).toBeHidden()
  for (const title of ['Four', 'Five', 'Six', 'Seven']) await addQuick(page, title)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  await expect(prompt).toBeHidden()
})

test('Add photo saves the headshot and ends the asking', async ({ page }) => {
  await openFreshApp(page)
  await signInForTest(page, 'photoadd')
  await page.getByTestId('photo-prompt-input').setInputFiles(photoFile('me.png', 800, 500))
  await expect(page.getByTestId('photo-prompt')).toBeHidden()
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await expect(page.getByTestId('headshot-image')).toBeVisible()
})

test('a photo added on the Me tab means it is never asked', async ({ page }) => {
  await openFreshApp(page)
  await addQuick(page, 'One')
  await page.getByRole('tab', { name: 'Me', exact: true }).click()
  await page.getByTestId('headshot-input').setInputFiles(photoFile('me.png', 800, 500))
  await expect(page.getByTestId('headshot-image')).toBeVisible()
  await signInForTest(page, 'photome')
  await expect(page.getByTestId('photo-prompt')).toBeHidden()
})
