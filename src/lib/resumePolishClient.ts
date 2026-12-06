// The phone's side of Polish with AI: send the words of the achievements
// (never photos, the headshot, or contact details), get checked entries back.
// One call is one run: reviewing, undoing lines and exporting call nothing.

import { AiUnavailableError, postAi } from './aiClient'
import type { AchievementSummary, ResumePolishResponse } from './aiTypes'
import { buildDraft, type PolishDraft } from './resumePolish'
import type { Achievement } from './types'

export async function polishWithAi(achievements: Achievement[], name: string, goal: string, categories: string[]): Promise<PolishDraft> {
  const items: AchievementSummary[] = achievements.map(({ id, title, category, date, note, organisation, role, result }) => ({
    id, title, category, date, note, organisation, role, result,
  }))
  const result = await postAi<ResumePolishResponse>('/api/summary', { mode: 'resume', name, goal, categories, achievements: items })
  if (!result.ok) throw new AiUnavailableError(result.message)
  return buildDraft(result.polish, achievements, result.mock)
}
