// Reading and saving the optional "Résumé details" on this device.

import { db } from './db'
import { cleanResumeDetails, type ResumeDetails } from './validation'

// undefined means nothing has ever been saved (so the email may be prefilled).
export async function getResumeDetails(): Promise<ResumeDetails | undefined> {
  const row = await db.settings.get('resumeDetails')
  return row ? cleanResumeDetails(row.value) : undefined
}

export async function saveResumeDetails(details: ResumeDetails): Promise<void> {
  await db.settings.put({ key: 'resumeDetails', value: details })
}
