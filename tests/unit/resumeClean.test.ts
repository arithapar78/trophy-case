import { describe, expect, it } from 'vitest'
import { fitPieces, fitSentences, measure } from '../../src/lib/pdfText'
import {
  dropPhotoTalk,
  hasContactDetails,
  highSchoolStart,
  isBeforeHighSchool,
  mergeDuplicates,
  planResume,
  sectionForItem,
  type ResumeInput,
} from '../../src/lib/resume'
import { layoutResume } from '../../src/lib/resumeLayout'
import { STARTER_CATEGORIES, type Achievement } from '../../src/lib/types'
import { EMPTY_RESUME_DETAILS } from '../../src/lib/validation'

let n = 0
function a(over: Partial<Achievement> = {}): Achievement {
  n++
  return {
    id: `c${n}`,
    title: `Thing ${n}`,
    date: '2025-05-10',
    category: 'School',
    note: '',
    organisation: '',
    role: '',
    result: '',
    createdAt: n,
    updatedAt: n,
    ...over,
  }
}

function input(achievements: Achievement[], over: Partial<ResumeInput> = {}): ResumeInput {
  return {
    achievements,
    rankings: new Map(),
    goal: '',
    goalFirst: true,
    fallbackName: '',
    showPhoto: false,
    includeBeforeHighSchool: false,
    categoryOrder: [...STARTER_CATEGORIES],
    ...over,
  }
}

describe('T19.1 photo talk and the coaching summary stay off the résumé', () => {
  it('drops sentences about the photo itself, keeps the rest', () => {
    const note = 'Placed third in the regional debate. The photo shows a website with a trophy. No certificate is visible. Spoke on climate policy.'
    expect(dropPhotoTalk(note)).toBe('Placed third in the regional debate. Spoke on climate policy.')
    expect(dropPhotoTalk("I can't read the name. It appears to be a medal.")).toBe('')
    expect(dropPhotoTalk('Led the team of 12 and raised $400.')).toBe('Led the team of 12 and raised $400.')
  })

  it('a photo-talk note never reaches the résumé model', () => {
    const plan = planResume(input([a({ note: 'The photo shows a website. Built the site for the club.' })]))
    expect(plan.model.sections[0].entries[0].note).toBe('Built the site for the club.')
  })

  it('the résumé has no summary unless one is given (the coaching summary is not an input at all)', () => {
    expect(planResume(input([a()])).model.summary).toBe('')
    expect(planResume(input([a()], { summary: 'Robotics captain.' })).model.summary).toBe('Robotics captain.')
  })
})

describe('T19.2 duplicate merge', () => {
  it('merges the same title in the same month, ignoring case, spacing, punctuation and a year', () => {
    const items = mergeDuplicates([
      a({ title: 'Scratch Summer Program', date: '2023-07-05', note: 'Short.' }),
      a({ title: 'scratch  summer program!', date: '2023-07-20', note: 'A fuller note about the program.', result: 'Finished' }),
      a({ title: 'Scratch Summer Program 2023', date: '2023-07-01' }),
    ])
    expect(items).toHaveLength(1)
    expect(items[0].date).toBe('2023-07-20')
    expect(items[0].note).toBe('A fuller note about the program.')
    expect(items[0].result).toBe('Finished')
    expect(items[0].sourceIds).toHaveLength(3)
  })

  it('keeps the same title in different months apart', () => {
    expect(mergeDuplicates([a({ title: 'Debate', date: '2023-01-05' }), a({ title: 'Debate', date: '2023-02-05' })])).toHaveLength(2)
  })

  it('a merged achievement appears once, in one section', () => {
    const plan = planResume(input([a({ title: 'Robotics', category: 'School' }), a({ title: 'Robotics', category: 'Awards' })]))
    const count = plan.model.sections.reduce((sum, s) => sum + s.entries.length, 0)
    expect(count).toBe(1)
    expect(plan.model.sections).toHaveLength(1)
  })
})

describe('T19.3 no "..." anywhere', () => {
  const long = 'First sentence is short. Second sentence is a bit longer than the first one was. ' + 'Third sentence keeps going and going '.repeat(8) + 'until the end.'

  it('cuts back to whole sentences that fit', () => {
    const lines = fitSentences(long, 300, 'regular', 10, 2)
    const text = lines.join(' ')
    expect(lines.length).toBeLessThanOrEqual(2)
    expect(text).not.toContain('...')
    expect(text.endsWith('.')).toBe(true)
    expect(long.startsWith(text)).toBe(true)
  })

  it('leaves the note out if not even one sentence fits', () => {
    expect(fitSentences('word '.repeat(200) + 'end.', 200, 'regular', 10, 2)).toEqual([])
  })

  it('drops the trailing pieces of a facts line instead of cutting it', () => {
    const line = fitPieces(['Captain, Westlake High School Robotics Team', '1st place at the state championship finals'], ' | ', 260, 'regular', 10)
    expect(line).toBe('Captain, Westlake High School Robotics Team')
    expect(measure(line, 'regular', 10)).toBeLessThanOrEqual(260)
  })

  it('a whole résumé of long notes contains no "..." in any line', () => {
    const list = Array.from({ length: 30 }, (_, i) => a({ title: `A very long title that keeps going on ${i} `.repeat(4), note: long, role: 'Captain and founding member of the team', result: 'x'.repeat(70) }))
    const { pages } = layoutResume(planResume(input(list, { details: { ...EMPTY_RESUME_DETAILS, fullName: 'Ari' } })).model)
    for (const page of pages) for (const p of page) if (p.kind === 'text') expect(p.text).not.toContain('...')
  })
})

describe('T19.4 awards in the wrong place', () => {
  it('moves award-sounding items out of Other and custom categories', () => {
    expect(sectionForItem({ category: 'Other', title: 'Third place, state debate', result: '', section: undefined })).toBe('Honors & Awards')
    expect(sectionForItem({ category: 'Debate', title: 'Regional tournament', result: '1st place', section: undefined })).toBe('Honors & Awards')
    expect(sectionForItem({ category: 'Other', title: 'Best Speaker Award', result: '', section: undefined })).toBe('Honors & Awards')
  })
  it('leaves ordinary Other items, and other categories, alone', () => {
    expect(sectionForItem({ category: 'Other', title: 'Learned to juggle', result: '', section: undefined })).toBe('Additional Activities')
    expect(sectionForItem({ category: 'Sports', title: 'Swim meet winner', result: '', section: undefined })).toBe('Athletics')
  })
  it('an AI-chosen section wins', () => {
    expect(sectionForItem({ category: 'Other', title: 'x', result: '', section: 'Leadership' })).toBe('Leadership')
  })
})

describe('T19.5 before high school', () => {
  it('starts on 1 August four years before graduation', () => {
    expect(highSchoolStart('2028')).toBe('2024-08-01')
    expect(isBeforeHighSchool('2024-07-31', '2028')).toBe(true)
    expect(isBeforeHighSchool('2024-08-01', '2028')).toBe(false)
  })
  it('with no graduation year nothing is early, and nothing is guessed', () => {
    expect(highSchoolStart('')).toBeUndefined()
    expect(isBeforeHighSchool('2010-01-01', '')).toBe(false)
    expect(highSchoolStart('soon')).toBeUndefined()
  })
  it('leaves early items out by default, counts them, and the tick brings them back', () => {
    const list = [a({ title: 'Elementary spelling bee', date: '2019-05-01' }), a({ title: 'Varsity swim', date: '2025-05-01' })]
    const details = { ...EMPTY_RESUME_DETAILS, gradYear: '2028' }
    const off = planResume(input(list, { details }))
    expect(off.beforeHighSchool).toBe(1)
    expect(off.model.sections.flatMap((s) => s.entries.map((e) => e.title))).toEqual(['Varsity swim'])
    const on = planResume(input(list, { details, includeBeforeHighSchool: true }))
    expect(on.model.sections.flatMap((s) => s.entries.map((e) => e.title)).sort()).toEqual(['Elementary spelling bee', 'Varsity swim'])
  })
  it('without a graduation year everything is kept', () => {
    const list = [a({ date: '2015-05-01' }), a({ date: '2025-05-01' })]
    const plan = planResume(input(list, { details: EMPTY_RESUME_DETAILS }))
    expect(plan.beforeHighSchool).toBe(0)
    expect(plan.model.sections.flatMap((s) => s.entries)).toHaveLength(2)
  })
})

describe('contact details', () => {
  it('counts a name, an email or a phone', () => {
    expect(hasContactDetails(undefined, '')).toBe(false)
    expect(hasContactDetails(EMPTY_RESUME_DETAILS, '')).toBe(false)
    expect(hasContactDetails({ ...EMPTY_RESUME_DETAILS, phone: '555 1234' }, '')).toBe(true)
    expect(hasContactDetails(undefined, 'Ari')).toBe(true)
  })
})
