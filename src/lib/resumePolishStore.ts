// Saving and loading the accepted polish on this device (settings key
// `resumePolish`). It is résumé-only text: the achievements are never touched.

import { db } from './db'
import { cleanSavedPolish, type SavedPolish } from './resumePolish'

export async function getSavedPolish(): Promise<SavedPolish | undefined> {
  const row = await db.settings.get('resumePolish')
  return row ? cleanSavedPolish(row.value) : undefined
}

export async function savePolish(polish: SavedPolish): Promise<void> {
  await db.settings.put({ key: 'resumePolish', value: polish })
}

export async function clearPolish(): Promise<void> {
  await db.settings.delete('resumePolish')
}
