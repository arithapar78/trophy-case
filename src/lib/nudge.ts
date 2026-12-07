// The one-line "Added to your résumé. View it" bar after a new achievement
// is saved. It never blocks anything and goes away by itself.

export const NUDGE_MS = 6000

export type NudgeView = 'timeline' | 'scout' | 'me' | 'helper'

// Shown only for a moment after a new save, and never on the Me tab (it
// would point at the page you are already on).
export function nudgeVisible(shownAt: number | undefined, now: number, view: NudgeView): boolean {
  if (shownAt === undefined || view === 'me') return false
  return now - shownAt < NUDGE_MS
}

// Edits are not nudged: only an achievement that is new.
export function shouldNudgeAfterSave(mode: 'add' | 'edit'): boolean {
  return mode === 'add'
}
