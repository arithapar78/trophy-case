// The "Profile checklist" on the résumé card: five small things that make a
// résumé better. Pure, so the counting is tested without a browser. No
// streaks and no countdowns: it is a to-do list that goes away when done.

import type { ResumeDetails } from './validation'

export type ChecklistKey = 'photo' | 'details' | 'achievements' | 'goal' | 'export'

export interface ChecklistItem {
  key: ChecklistKey
  label: string
  done: boolean
}

export const ACHIEVEMENTS_TARGET = 5

export interface ChecklistInput {
  hasHeadshot: boolean
  details: ResumeDetails | undefined
  achievementCount: number
  goal: string
  exportedAt: number | undefined
}

export function profileChecklist(input: ChecklistInput): ChecklistItem[] {
  const d = input.details
  return [
    { key: 'photo', label: 'Add a profile photo', done: input.hasHeadshot },
    { key: 'details', label: 'Fill in your résumé details', done: Boolean(d && (d.fullName || d.email || d.phone)) },
    { key: 'achievements', label: `Save ${ACHIEVEMENTS_TARGET} or more achievements`, done: input.achievementCount >= ACHIEVEMENTS_TARGET },
    { key: 'goal', label: 'Set a goal', done: input.goal.trim() !== '' },
    { key: 'export', label: 'Export your first résumé', done: input.exportedAt !== undefined },
  ]
}

export function checklistProgress(items: ChecklistItem[]): { done: number; total: number; complete: boolean } {
  const done = items.filter((i) => i.done).length
  return { done, total: items.length, complete: done === items.length }
}
