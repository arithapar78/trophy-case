// POST /api/scout
// One message to Scout, the chat that knows the goal and the timeline. With
// mode "essay" it gives written feedback on a pasted essay instead.
// Needs a sign-in (see server/aiRoute.ts). Stores nothing: the conversation
// lives on the phone and travels up with each message.

import type { IncomingMessage, ServerResponse } from 'node:http'
import { runAiRoute } from '../server/aiRoute.js'
import type { EssayResponse, ScoutResponse } from '../src/lib/aiTypes.js'
import { essayFeedback, isEssayRequest } from '../server/essayFeedback.js'
import { askScout } from '../server/scout.js'

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await runAiRoute(req, res, 'scout', (body, apiKey): Promise<EssayResponse | ScoutResponse> =>
    isEssayRequest(body) ? essayFeedback(body, { apiKey }) : askScout(body, { apiKey }),
  )
}
