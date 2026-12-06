import { describe, expect, it } from 'vitest'
import { NUDGE_MS, nudgeVisible, shouldNudgeAfterSave } from '../../src/lib/nudge'
import { checklistProgress, profileChecklist, type ChecklistInput } from '../../src/lib/profileChecklist'
import { EMPTY_RESUME_DETAILS } from '../../src/lib/validation'
import { WHATS_NEW } from '../../src/lib/welcome'

const base: ChecklistInput = { hasHeadshot: false, details: undefined, achievementCount: 0, goal: '', exportedAt: undefined }
const done = (input: ChecklistInput) => profileChecklist(input).filter((i) => i.done).map((i) => i.key)

describe('T19.12 the profile checklist', () => {
  it('starts with nothing done', () => {
    expect(done(base)).toEqual([])
    expect(checklistProgress(profileChecklist(base))).toEqual({ done: 0, total: 5, complete: false })
  })

  it('counts each thing from what is saved', () => {
    expect(done({ ...base, hasHeadshot: true })).toEqual(['photo'])
    expect(done({ ...base, details: EMPTY_RESUME_DETAILS })).toEqual([]) // saved but empty is not "filled in"
    expect(done({ ...base, details: { ...EMPTY_RESUME_DETAILS, email: 'a@b.com' } })).toEqual(['details'])
    expect(done({ ...base, achievementCount: 4 })).toEqual([])
    expect(done({ ...base, achievementCount: 5 })).toEqual(['achievements'])
    expect(done({ ...base, goal: '  ' })).toEqual([])
    expect(done({ ...base, goal: 'MIT' })).toEqual(['goal'])
    expect(done({ ...base, exportedAt: 1 })).toEqual(['export'])
  })

  it('is complete, and so hidden, only when all five are done', () => {
    const all: ChecklistInput = { hasHeadshot: true, details: { ...EMPTY_RESUME_DETAILS, fullName: 'Ari' }, achievementCount: 7, goal: 'MIT', exportedAt: 1 }
    expect(checklistProgress(profileChecklist(all))).toEqual({ done: 5, total: 5, complete: true })
    expect(checklistProgress(profileChecklist({ ...all, goal: '' })).complete).toBe(false)
  })
})

describe('T19.10 the "Added to your résumé" nudge', () => {
  it('shows for 6 seconds after a new save, then not', () => {
    expect(NUDGE_MS).toBe(6000)
    expect(nudgeVisible(1000, 1000, 'timeline')).toBe(true)
    expect(nudgeVisible(1000, 6999, 'timeline')).toBe(true)
    expect(nudgeVisible(1000, 7000, 'timeline')).toBe(false)
  })
  it('never before a save, and never on the Me tab', () => {
    expect(nudgeVisible(undefined, 1000, 'timeline')).toBe(false)
    expect(nudgeVisible(1000, 1500, 'me')).toBe(false)
    expect(nudgeVisible(1000, 1500, 'scout')).toBe(true)
  })
  it('only new achievements nudge, not edits', () => {
    expect(shouldNudgeAfterSave('add')).toBe(true)
    expect(shouldNudgeAfterSave('edit')).toBe(false)
  })
})

describe('T19.4 the what\'s-new card', () => {
  it('announces the résumé once, under a new id', () => {
    expect(WHATS_NEW.id).toBe('2026-12-resume')
    expect(WHATS_NEW.items[0].title).toBe('Your résumé')
  })
})
