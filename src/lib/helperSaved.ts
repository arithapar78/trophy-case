// Phase 20, Feature 40.11: the schools a student has put on "my list". Only
// the school's id is saved; its numbers are read from the built-in data.

import { liveQuery } from 'dexie'
import { db } from './db'
import type { SavedCollege } from './helperTypes'

export async function saveCollege(id: string): Promise<void> {
  await db.savedColleges.put({ id, addedAt: Date.now() })
}

export async function unsaveCollege(id: string): Promise<void> {
  await db.savedColleges.delete(id)
}

export function watchSavedColleges(onChange: (saved: SavedCollege[]) => void): () => void {
  const sub = liveQuery(() => db.savedColleges.orderBy('addedAt').toArray()).subscribe({ next: onChange, error: () => onChange([]) })
  return () => sub.unsubscribe()
}
