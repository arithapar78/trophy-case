// The transcript read, server side (Phase 20, Feature 39.9). The student sends
// a photo or PDF of their transcript; the model lists the courses with their
// level; the function returns that list. It keeps nothing, returns no name,
// ID, address or grades (only course names, the year taken and the level), and
// with no API key it returns clearly labelled MOCK courses.

import {
  MAX_IMAGE_BASE64_LENGTH,
  MAX_PDF_BASE64_LENGTH,
  type TranscriptCourseDraft,
  type TranscriptRequest,
  type TranscriptResponse,
} from '../src/lib/aiTypes.js'
import { isValidISODate } from '../src/lib/dates.js'
import { COURSE_LEVELS } from '../src/lib/helperTypes.js'
import { MAX_COURSES, validateCourse } from '../src/lib/validation.js'
import { realAsk, withRetryRequest, type ToolSchema } from './aiCall.js'

export type CallTranscriptModel = (request: TranscriptRequest) => Promise<string>

export interface ReadTranscriptOptions {
  apiKey?: string
  callModel?: CallTranscriptModel
}

export function isTranscriptRequest(body: unknown): body is TranscriptRequest {
  if (typeof body !== 'object' || body === null) return false
  const b = body as Partial<TranscriptRequest>
  return (
    b.mode === 'transcript' &&
    typeof b.fileBase64 === 'string' &&
    b.fileBase64.length > 0 &&
    (b.fileKind === 'image' || b.fileKind === 'pdf') &&
    typeof b.today === 'string' &&
    isValidISODate(b.today)
  )
}

export const TRANSCRIPT_PROMPT = `This is a high school transcript. List the courses on it so a student can build a course list.
Reply with JSON only, in exactly this shape:
{"courses": [{"name": string, "gradeYear": number | null, "level": string}]}
Rules:
- name: the course title only, for example "AP Biology" or "Algebra II Honors"
- gradeYear: the high school grade it was taken in, 9, 10, 11 or 12, or null if the transcript does not show it
- level: exactly one of ${COURSE_LEVELS.join(', ')}. Use "ap" for AP courses, "honors" for Honors, "ib-hl" or "ib-sl" for IB, "dual-enrollment" for college courses taken in high school, "a-level" for A-levels, otherwise "regular"
- Do NOT include the student's name, ID number, address, school name, teachers, or any grade or score. Only course names, the year, and the level.
- Do not invent courses that are not on the page.`

export function mockCourses(): TranscriptCourseDraft[] {
  return [
    { name: 'MOCK: AP Biology', gradeYear: 11, level: 'ap' },
    { name: 'MOCK: Algebra II Honors', gradeYear: 10, level: 'honors' },
    { name: 'MOCK: English 9', gradeYear: 9, level: 'regular' },
  ]
}

// Turns the model's text into safe course drafts. A course that does not pass
// the same rules as one typed by hand is left out, and the list is capped.
export function parseTranscriptAnswer(text: string): TranscriptCourseDraft[] {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return []
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    return []
  }
  const list = (raw as { courses?: unknown }).courses
  if (!Array.isArray(list)) return []
  const kept: TranscriptCourseDraft[] = []
  for (const item of list.slice(0, MAX_COURSES)) {
    const c = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {}
    const gradeYear = typeof c.gradeYear === 'number' && Number.isInteger(c.gradeYear) && c.gradeYear >= 9 && c.gradeYear <= 12 ? c.gradeYear : null
    // Check the name and level with the course rules; the year may be empty here.
    const checked = validateCourse({ name: c.name, gradeYear: gradeYear ?? 9, level: c.level, planned: false }, 'check')
    if (checked.ok) kept.push({ name: checked.value.name, gradeYear, level: checked.value.level })
  }
  return kept
}

export async function readTranscript(body: unknown, options: ReadTranscriptOptions = {}): Promise<TranscriptResponse> {
  if (!isTranscriptRequest(body)) return { ok: false, message: 'No transcript was sent.' }
  const limit = body.fileKind === 'pdf' ? MAX_PDF_BASE64_LENGTH : MAX_IMAGE_BASE64_LENGTH
  if (body.fileBase64.length > limit) return { ok: false, message: 'That file is too big to send. Try a smaller photo.' }

  if (!options.apiKey) return { ok: true, courses: mockCourses(), mock: true }

  const callModel = options.callModel ?? (await realCallModel(options.apiKey))
  try {
    const courses = parseTranscriptAnswer(await callModel(body))
    if (courses.length === 0) return { ok: false, message: "The AI couldn't find any courses on that. Add them yourself this time." }
    return { ok: true, courses, mock: false }
  } catch {
    return { ok: false, message: "The AI couldn't read that transcript. Add your courses yourself this time." }
  }
}

const COURSES_SCHEMA: ToolSchema = {
  type: 'object',
  properties: {
    courses: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, gradeYear: { type: ['number', 'null'] }, level: { type: 'string' } },
        required: ['name', 'gradeYear', 'level'],
      },
    },
  },
  required: ['courses'],
}

async function realCallModel(apiKey: string): Promise<CallTranscriptModel> {
  const ask = withRetryRequest(await realAsk(apiKey))
  return (request) =>
    ask({
      messages: [
        {
          role: 'user',
          content: [
            request.fileKind === 'pdf'
              ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: request.fileBase64 } }
              : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: request.fileBase64 } },
            { type: 'text', text: TRANSCRIPT_PROMPT },
          ],
        },
      ],
      maxTokens: 3000,
      schema: COURSES_SCHEMA,
    })
}
