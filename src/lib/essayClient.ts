// Phase 20, Feature 41.6: asks for feedback on a pasted essay. Sent only when
// the student taps Send, and never when signed out.

import { postAi, AiSignInRequiredError } from './aiClient'
import { getToken } from './account'
import type { EssayRequest, EssayResponse } from './aiTypes'

export async function askEssayFeedback(kind: EssayRequest['kind'], text: string): Promise<{ feedback: string; mock: boolean }> {
  if (!getToken()) throw new AiSignInRequiredError('Sign in to use AI.')
  const body: EssayRequest = { mode: 'essay', kind, text }
  const result = await postAi<Extract<EssayResponse, { ok: true }>>('/api/scout', body)
  return { feedback: result.feedback, mock: result.mock }
}
