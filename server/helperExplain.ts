// The college list explanation, server side (Phase 20, Feature 40.10). The
// app has already worked out each school's tier and range. The model is only
// asked to put the reasons in plain words. It is given numbers and school
// names and nothing else, answers by school number, and its text is checked
// (src/lib/helperExplainCheck.ts). MOCK with no key. Stores nothing.

import {
  MAX_EXPLAIN_SCHOOLS,
  type HelperExplainRequest,
  type HelperExplainResponse,
  type HelperExplainSchool,
} from '../src/lib/aiTypes.js'
import { MAX_OVERVIEW_LENGTH, acceptExplanations, overviewIsClean } from '../src/lib/helperExplainCheck.js'
import { realCallText, type CallText, type ToolSchema } from './aiCall.js'
import { salvageObjects } from './goalAdvice.js'

export interface HelperExplainOptions {
  apiKey?: string
  callText?: CallText
}

export function isHelperRequest(body: unknown): boolean {
  return typeof body === 'object' && body !== null && (body as { mode?: unknown }).mode === 'helper'
}

function isSchool(value: unknown): value is HelperExplainSchool {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<HelperExplainSchool>
  return (
    typeof s.n === 'number' &&
    typeof s.name === 'string' &&
    s.name.length <= 200 &&
    (s.tier === 'reach' || s.tier === 'target' || s.tier === 'safety') &&
    typeof s.range === 'string' &&
    Array.isArray(s.used) &&
    s.used.every((u) => typeof u === 'string') &&
    Array.isArray(s.notUsed) &&
    s.notUsed.every((u) => typeof u === 'string')
  )
}

export function checkHelperRequest(body: unknown): body is HelperExplainRequest {
  if (typeof body !== 'object' || body === null) return false
  const b = body as Partial<HelperExplainRequest>
  return (
    b.mode === 'helper' &&
    typeof b.student === 'object' &&
    b.student !== null &&
    Array.isArray(b.schools) &&
    b.schools.length > 0 &&
    b.schools.length <= MAX_EXPLAIN_SCHOOLS &&
    b.schools.every(isSchool)
  )
}

export function helperPrompt(req: HelperExplainRequest): string {
  const s = req.student
  const facts = [
    s.gradYear !== undefined && `graduating ${s.gradYear}`,
    s.gpaUnweighted !== undefined && `unweighted GPA ${s.gpaUnweighted}${s.gpaScale ? ` on a ${s.gpaScale} scale` : ''}`,
    s.gpaWeighted !== undefined && `weighted GPA ${s.gpaWeighted}`,
    s.satReadingWriting !== undefined && `SAT Reading and Writing ${s.satReadingWriting}`,
    s.satMath !== undefined && `SAT Math ${s.satMath}`,
    s.actComposite !== undefined && `ACT ${s.actComposite}`,
    `${s.courses} courses entered, ${s.advancedCourses} advanced`,
    s.majors.length > 0 && `interested in ${s.majors.join(', ')}`,
  ].filter(Boolean)
  const list = req.schools
    .map((x) => `${x.n}. ${x.name}: ${x.tier}, estimated range ${x.range}. Used: ${x.used.join(', ') || 'nothing'}.${x.notUsed.length ? ` Left out: ${x.notUsed.join(' ')}` : ''}`)
    .join('\n')
  return `A student (13 to 18) was shown a college list. An app has already worked out each school's tier and estimated range with a simple formula. Your only job is to explain, in plain words, why each school landed where it did.

About the student: ${facts.join('; ')}.

The schools, numbered:
${list}

Reply with JSON only, no other text, in exactly this shape:
{"overview": string, "schools": [{"n": number, "text": string}, ...]}

Rules:
- overview: 1 or 2 sentences about the list as a whole. Start by saying this is an estimate, not a prediction.
- One entry per school, by its number. "text" is 1 or 2 short sentences: what in the student's numbers or the inputs above explains the tier.
- Use only the numbers above. Never state a percentage or a chance, never change a tier, never add or mention a school that is not in the list, never promise an outcome.
- Say plainly when an input was left out, and what that does to how sure the estimate is.
- Warm and plain, no exclamation marks, no flattery.`
}

export function mockExplain(req: HelperExplainRequest): HelperExplainResponse {
  return {
    ok: true,
    mock: true,
    overview: 'MOCK: this is sample text, because no API key is set on this server. It is an estimate, not a prediction.',
    explanations: req.schools.map((s) => ({ n: s.n, text: `MOCK: a sample explanation for ${s.name}, which the app placed as ${s.tier}.` })),
  }
}

const EXPLAIN_SCHEMA: ToolSchema = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    schools: { type: 'array', items: { type: 'object', properties: { n: { type: 'integer' }, text: { type: 'string' } }, required: ['n', 'text'] } },
  },
  required: ['overview', 'schools'],
}

export async function explainList(body: unknown, options: HelperExplainOptions = {}): Promise<HelperExplainResponse> {
  if (!checkHelperRequest(body)) return { ok: false, message: "Couldn't read your list. Try again." }
  if (!options.apiKey) return mockExplain(body)

  const callText = options.callText ?? (await realCallText(options.apiKey))
  try {
    const answer = await callText(helperPrompt(body), 1500, EXPLAIN_SCHEMA)
    const top = salvageObjects(answer).find((o) => Array.isArray(o.schools))
    if (!top) return { ok: false, message: "The AI's answer came back muddled. Try again." }
    const overview = typeof top.overview === 'string' ? top.overview.trim().slice(0, MAX_OVERVIEW_LENGTH) : ''
    return {
      ok: true,
      mock: false,
      overview: overviewIsClean(overview) ? overview : '',
      explanations: acceptExplanations(top.schools, body.schools),
    }
  } catch {
    return { ok: false, message: "The AI couldn't explain your list right now. Try again in a minute." }
  }
}
