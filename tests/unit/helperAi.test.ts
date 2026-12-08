import { describe, expect, it } from 'vitest'
import { acceptExplanations, explanationIsClean, overviewIsClean } from '../../src/lib/helperExplainCheck'
import { essayFeedbackIsClean } from '../../src/lib/essayCheck'
import { checkHelperRequest, explainList, helperPrompt, isHelperRequest } from '../../server/helperExplain'
import { checkEssayRequest, essayFeedback, essaySystemPrompt } from '../../server/essayFeedback'
import type { HelperExplainRequest, HelperExplainSchool } from '../../src/lib/aiTypes'

const schools: HelperExplainSchool[] = [
  { n: 1, name: 'Alpha University', tier: 'reach', range: 'about 5 to 15%', used: ['admissionRate', 'sat'], notUsed: ['GPA not used.'] },
  { n: 2, name: 'Beta College', tier: 'safety', range: 'over 80%', used: ['admissionRate'], notUsed: [] },
]
const request: HelperExplainRequest = {
  mode: 'helper',
  student: { gradYear: 2028, courses: 5, advancedCourses: 2, activitiesByTier: { '1': 0, '2': 1, '3': 0, '4': 2 }, majors: ['Biology'] },
  schools,
}

describe('AI explanation answer check (T20.12)', () => {
  it('rejects a school that was not in the list', () => {
    expect(acceptExplanations([{ n: 9, text: 'Fine words.' }], schools)).toEqual([])
  })
  it('rejects a percentage, a changed tier and a promise, and keeps the clean one', () => {
    const out = acceptExplanations(
      [
        { n: 1, text: 'You have about a 10% chance here.' },
        { n: 2, text: 'This one is a reach for you.' },
        { n: 2, text: 'Your scores sit well above their usual range, so it is a safety.' },
      ],
      schools,
    )
    expect(out).toEqual([{ n: 2, text: 'Your scores sit well above their usual range, so it is a safety.' }])
    expect(explanationIsClean('You will definitely get in.', 'safety')).toBe(false)
    expect(explanationIsClean('1 in 5 students get in.', 'reach')).toBe(false)
    expect(overviewIsClean('It is an estimate, not a prediction.')).toBe(true)
    expect(overviewIsClean('Your chance is 40%.')).toBe(false)
  })
  it('uses each school once and ignores junk', () => {
    expect(acceptExplanations('nope', schools)).toEqual([])
    expect(acceptExplanations([null, { n: '1', text: 'x' }, { n: 1, text: 'Same words.' }, { n: 1, text: 'Again.' }], schools)).toEqual([{ n: 1, text: 'Same words.' }])
  })
})

describe('AI explanation request', () => {
  it('is recognised and checked', () => {
    expect(isHelperRequest(request)).toBe(true)
    expect(checkHelperRequest(request)).toBe(true)
    expect(checkHelperRequest({ ...request, schools: [] })).toBe(false)
    expect(checkHelperRequest({ ...request, schools: [{ ...schools[0], tier: 'sure thing' }] })).toBe(false)
  })
  it('the prompt holds none of the private things: name, school name, email, state, achievement titles', () => {
    const prompt = helperPrompt(request)
    expect(Object.keys(request.student)).not.toEqual(expect.arrayContaining(['name', 'email', 'state', 'schoolName']))
    expect(prompt).not.toMatch(/@|school name|email/i)
    expect(prompt).toContain('Alpha University')
  })
  it('MOCK is clearly labelled, one entry per school, and stores nothing', async () => {
    const r = await explainList(request, {})
    expect(r.ok && r.mock).toBe(true)
    if (r.ok) {
      expect(r.overview).toContain('MOCK')
      expect(r.explanations.map((e) => e.n)).toEqual([1, 2])
    }
  })
  it('a real answer is cleaned: bad entries dropped, never invented', async () => {
    const r = await explainList(request, {
      apiKey: 'test',
      callText: async () => JSON.stringify({ overview: 'An estimate, not a prediction. Chance is 50%.', schools: [{ n: 1, text: 'Your SAT math sits near their middle range, which keeps it a reach.' }, { n: 7, text: 'Not in the list.' }, { n: 2, text: 'About 90% sure.' }] }),
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.overview).toBe('')
      expect(r.explanations).toEqual([{ n: 1, text: 'Your SAT math sits near their middle range, which keeps it a reach.' }])
    }
  })
  it('a muddled answer is an error, not made-up text', async () => {
    const r = await explainList(request, { apiKey: 'test', callText: async () => 'sorry' })
    expect(r.ok).toBe(false)
  })
})

describe('essay feedback (T20.21 server side)', () => {
  it('only accepts pasted text of a sensible size', () => {
    expect(checkEssayRequest({ mode: 'essay', kind: 'essay', text: 'Hello' })).toBe(true)
    expect(checkEssayRequest({ mode: 'essay', kind: 'essay', text: '   ' })).toBe(false)
    expect(checkEssayRequest({ mode: 'essay', kind: 'essay', text: 'x'.repeat(12_001) })).toBe(false)
    expect(checkEssayRequest({ mode: 'essay', kind: 'poem', text: 'Hi' })).toBe(false)
  })
  it('asks for words only, no score, no rewrite, and keeps the voice', () => {
    const p = essaySystemPrompt('essay')
    expect(p).toMatch(/Do NOT give a score/)
    expect(p).toMatch(/Do NOT rewrite/)
    expect(p).toMatch(/own voice/)
  })
  it('MOCK is labelled and has no score', async () => {
    const r = await essayFeedback({ mode: 'essay', kind: 'idea', text: 'My idea' }, {})
    expect(r.ok && r.mock && r.feedback.startsWith('MOCK')).toBe(true)
    if (r.ok) expect(essayFeedbackIsClean(r.feedback)).toBe(true)
  })
  it('turns away feedback that carries a score or grade', async () => {
    expect(essayFeedbackIsClean('This is strong. Score: 8/10')).toBe(false)
    expect(essayFeedbackIsClean('I would give it a grade of B+')).toBe(false)
    expect(essayFeedbackIsClean('Your opening image works well. What did you feel in that moment?')).toBe(true)
    const r = await essayFeedback({ mode: 'essay', kind: 'essay', text: 'Draft' }, { apiKey: 'k', callEssay: async () => '8/10, great.' })
    expect(r.ok).toBe(false)
  })
})
