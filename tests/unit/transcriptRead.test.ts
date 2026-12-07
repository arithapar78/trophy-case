// Phase 20, Feature 39.9: the transcript read. MOCK without a key, a checked
// answer with one, and nothing about the student in what comes back.

import { describe, expect, it, vi } from 'vitest'
import { MAX_IMAGE_BASE64_LENGTH, MAX_PDF_BASE64_LENGTH } from '../../src/lib/aiTypes'
import { CREDIT_COST } from '../../src/lib/credits'
import { checkTranscriptFile, MAX_PDF_BYTES } from '../../src/lib/helperTranscript'
import { isTranscriptRequest, mockCourses, parseTranscriptAnswer, readTranscript, TRANSCRIPT_PROMPT } from '../../server/transcriptRead'

const today = '2026-12-07'
const request = { mode: 'transcript' as const, fileBase64: 'aGVsbG8=', fileKind: 'image' as const, today }

describe('what counts as a transcript request', () => {
  it('needs the mode, a file, a kind and a real date', () => {
    expect(isTranscriptRequest(request)).toBe(true)
    expect(isTranscriptRequest({ ...request, mode: 'photo' })).toBe(false)
    expect(isTranscriptRequest({ ...request, fileBase64: '' })).toBe(false)
    expect(isTranscriptRequest({ ...request, fileKind: 'doc' })).toBe(false)
    expect(isTranscriptRequest({ ...request, today: 'soon' })).toBe(false)
    expect(isTranscriptRequest(undefined)).toBe(false)
    // A plain photo request is not mistaken for one.
    expect(isTranscriptRequest({ imageBase64: 'x', today })).toBe(false)
  })
})

describe('MOCK mode (no key)', () => {
  it('returns labelled sample courses and never touches the network', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    const result = await readTranscript(request)
    expect(result).toEqual({ ok: true, courses: mockCourses(), mock: true })
    expect(mockCourses().every((c) => c.name.startsWith('MOCK'))).toBe(true)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('costs one credit, like a photo', () => {
    expect(CREDIT_COST.photo).toBe(1)
  })
})

describe('size checks', () => {
  it('refuses an image or a PDF over its limit', async () => {
    const bigImage = await readTranscript({ ...request, fileBase64: 'a'.repeat(MAX_IMAGE_BASE64_LENGTH + 1) })
    const bigPdf = await readTranscript({ ...request, fileKind: 'pdf', fileBase64: 'a'.repeat(MAX_PDF_BASE64_LENGTH + 1) })
    expect(bigImage.ok).toBe(false)
    expect(bigPdf.ok).toBe(false)
  })

  it('on the phone, a big PDF and a wrong file type are refused with a plain message', () => {
    expect(checkTranscriptFile({ type: 'application/pdf', size: MAX_PDF_BYTES + 1 }).ok).toBe(false)
    expect(checkTranscriptFile({ type: 'application/pdf', size: 1000 })).toEqual({ ok: true, kind: 'pdf' })
    expect(checkTranscriptFile({ type: 'image/heic', size: 1000 })).toEqual({ ok: true, kind: 'image' })
    const bad = checkTranscriptFile({ type: 'text/plain', size: 10 })
    expect(bad.ok).toBe(false)
  })
})

describe('the model answer is checked', () => {
  it('keeps good courses, leaves a missing year empty, drops bad ones', () => {
    const answer = JSON.stringify({
      courses: [
        { name: 'AP Biology', gradeYear: 11, level: 'ap' },
        { name: 'Algebra II', gradeYear: null, level: 'regular' },
        { name: 'Welding', gradeYear: 11, level: 'astronaut' },
        { name: '', gradeYear: 10, level: 'regular' },
        { name: 'Art', gradeYear: 14, level: 'regular' },
        'junk',
      ],
    })
    expect(parseTranscriptAnswer(answer)).toEqual([
      { name: 'AP Biology', gradeYear: 11, level: 'ap' },
      { name: 'Algebra II', gradeYear: null, level: 'regular' },
      { name: 'Art', gradeYear: null, level: 'regular' },
    ])
  })

  it('returns nothing, not a crash, for text that is not JSON', () => {
    expect(parseTranscriptAnswer('sorry')).toEqual([])
    expect(parseTranscriptAnswer('{"courses": "none"}')).toEqual([])
    expect(parseTranscriptAnswer('{ broken')).toEqual([])
  })

  it('gives only course name, year and level: extra fields such as a student name are thrown away', () => {
    const [c] = parseTranscriptAnswer(JSON.stringify({ courses: [{ name: 'English 10', gradeYear: 10, level: 'regular', studentName: 'Sam Lee', grade: 'A', address: '1 Main St' }] }))
    expect(Object.keys(c).sort()).toEqual(['gradeYear', 'level', 'name'])
  })

  it('caps the list', () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ name: `Course ${i}`, gradeYear: 10, level: 'regular' }))
    expect(parseTranscriptAnswer(JSON.stringify({ courses: many })).length).toBeLessThanOrEqual(80)
  })

  it('with a real key the answer goes through the same check, and an unusable one is a plain failure', async () => {
    const good = await readTranscript(request, { apiKey: 'k', callModel: async () => '{"courses":[{"name":"Chemistry","gradeYear":10,"level":"honors"}]}' })
    expect(good).toEqual({ ok: true, courses: [{ name: 'Chemistry', gradeYear: 10, level: 'honors' }], mock: false })
    const empty = await readTranscript(request, { apiKey: 'k', callModel: async () => '{"courses":[]}' })
    expect(empty.ok).toBe(false)
    const thrown = await readTranscript(request, { apiKey: 'k', callModel: async () => { throw new Error('boom') } })
    expect(thrown.ok).toBe(false)
    if (!thrown.ok) expect(thrown.message).not.toMatch(/boom/)
  })

  it('tells the model not to return a name, ID, address or grades', () => {
    expect(TRANSCRIPT_PROMPT).toMatch(/Do NOT include the student's name/)
  })
})
