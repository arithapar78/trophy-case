// The optional headshot on the Me tab (Phase 18). It lives in the settings
// table as a small JPEG and never leaves the phone: no server, no AI.

import { db } from './db'
import { checkPhotoFile, prepareHeadshot } from './photos'

export async function getHeadshot(): Promise<Blob | undefined> {
  const row = await db.settings.get('profileHeadshot')
  return row?.value instanceof Blob ? row.value : undefined
}

// Saves a chosen file as the headshot. Returns a message a 14-year-old can
// read when the file is refused; nothing is saved in that case.
export async function saveHeadshotFile(file: File): Promise<{ ok: true } | { ok: false; message: string }> {
  const check = checkPhotoFile(file)
  if (!check.ok) return check
  try {
    const { blob } = await prepareHeadshot(file)
    await db.settings.put({ key: 'profileHeadshot', value: blob })
    return { ok: true }
  } catch {
    return { ok: false, message: "Couldn't use that photo. Try a different one." }
  }
}

export async function removeHeadshot(): Promise<void> {
  await db.settings.delete('profileHeadshot')
}

// "Ari Thapar" becomes "AT"; one name gives one letter; nothing gives "".
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const first = Array.from(words[0])[0]
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : ''
  return (first + last).toUpperCase()
}
