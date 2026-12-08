// POST /api/summary
// Three jobs on one function (Vercel Hobby allows only 12, see gotcha 10):
// the Me tab's "who you are" summary, (with mode "resume") Polish with AI for
// the résumé, and (with mode "helper") the college list explanation. Needs a sign-in (see server/aiRoute.ts). Text only,
// never photos. Stores nothing.

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { HelperExplainResponse, ResumePolishResponse, SummaryResponse } from '../src/lib/aiTypes.js'
import { runAiRoute } from '../server/aiRoute.js'
import { explainList, isHelperRequest } from '../server/helperExplain.js'
import { isResumeRequest, polishResume } from '../server/resumePolish.js'
import { writeSummary } from '../server/summary.js'

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await runAiRoute(req, res, 'summary', (body, apiKey): Promise<HelperExplainResponse | ResumePolishResponse | SummaryResponse> =>
    isHelperRequest(body) ? explainList(body, { apiKey }) : isResumeRequest(body) ? polishResume(body, { apiKey }) : writeSummary(body, { apiKey }),
  )
}
