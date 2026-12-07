import 'fake-indexeddb/auto'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { beforeEach, describe, expect, it } from 'vitest'
import handler from '../../api/summary'
import { signIn } from '../../server/auth'
import { getCreditsFor } from '../../server/credits'
import { checkPolishRequest, mockPolish, parsePolish, polishPrompt, polishResume } from '../../server/resumePolish'
import { setStoreForTests } from '../../server/storeInstance'
import { memoryStore } from '../../server/store'
import { BACKUP_FORMAT, buildBackup, deleteEverything, restoreBackup } from '../../src/lib/backup'
import { db } from '../../src/lib/db'
import { checkPolishedNote, checkPolishedSummary, checkPolishedTitle, inventedFact, similarTitles } from '../../src/lib/polishCheck'
import { planResume, type ResumeInput } from '../../src/lib/resume'
import { buildDraft, changedSincePolish, savedFromDraft, type SavedPolish } from '../../src/lib/resumePolish'
import { getSavedPolish, savePolish } from '../../src/lib/resumePolishStore'
import type { AchievementSummary, ResumePolishRequest } from '../../src/lib/aiTypes'
import { STARTER_CATEGORIES, type Achievement } from '../../src/lib/types'
import { zipSync } from 'fflate'

function item(over: Partial<AchievementSummary> = {}): AchievementSummary {
  return { id: 'x', title: 'Robotics Club', category: 'School', date: '2025-05-10', note: '', organisation: '', role: '', result: '', ...over }
}
function request(achievements: AchievementSummary[], over: Partial<ResumePolishRequest> = {}): ResumePolishRequest {
  return { mode: 'resume', name: 'Ari Thapar', goal: '', categories: [...STARTER_CATEGORIES], achievements, ...over }
}
const answer = (obj: unknown) => JSON.stringify(obj)

describe('T19.6 parsing the AI answer', () => {
  const two = request([
    item({ id: 'a', title: 'Scratch Summer Program', note: 'learned scratch tran with friends' }),
    item({ id: 'b', title: 'Scratch Summer Programme', note: 'built games' }),
    item({ id: 'c', title: 'Debate Nationals', note: 'I want third place', category: 'Other' }),
  ])

  it('accepts a good answer, merging the same thing written twice', () => {
    const polish = parsePolish(
      answer({
        summary: 'Student programmer and debater with experience in game design and public speaking.',
        entries: [
          { from: [1, 2], title: 'Scratch Summer Program', line: 'Built games in Scratch with a team of friends.', section: 'Academics' },
          { from: [3], title: 'Debate Nationals', line: 'Earned third place.', section: 'Honors & Awards' },
        ],
      }),
      two,
    )
    expect(polish?.entries).toEqual([
      { sourceIds: ['a', 'b'], title: 'Scratch Summer Program', note: 'Built games in Scratch with a team of friends.', section: 'Academics' },
      { sourceIds: ['c'], title: 'Debate Nationals', note: 'Earned third place.', section: 'Honors & Awards' },
    ])
    expect(polish?.summary).toMatch(/programmer/)
  })

  it('refuses an answer that is not usable', () => {
    expect(parsePolish('Sorry, I cannot do that.', two)).toBeUndefined()
    expect(parsePolish(answer({ nothing: true }), two)).toBeUndefined()
    expect(parsePolish(answer({ summary: '', entries: [] }), two)).toBeUndefined()
  })

  it('a section that is not on the list falls back to the usual one', () => {
    const polish = parsePolish(answer({ summary: '', entries: [{ from: [3], title: 'Debate Nationals', line: 'Earned third place.', section: 'Hall of Fame' }] }), two)
    expect(polish?.entries[0].section).toBe('')
  })

  it('a merge pointing at a number that does not exist is ignored', () => {
    const polish = parsePolish(answer({ summary: '', entries: [{ from: [1, 99], title: 'Scratch Summer Program', line: '', section: '' }, { from: [3], title: 'Debate Nationals', line: '', section: '' }] }), two)
    expect(polish?.entries.map((e) => e.sourceIds)).toEqual([['c']])
  })

  it('a number used twice is only used the first time', () => {
    const polish = parsePolish(answer({ summary: '', entries: [{ from: [3], title: 'Debate Nationals', line: '', section: '' }, { from: [3], title: 'Debate Nationals', line: '', section: '' }] }), two)
    expect(polish?.entries).toHaveLength(1)
  })

  it('two different things are never merged', () => {
    const polish = parsePolish(answer({ summary: '', entries: [{ from: [1, 3], title: 'Scratch Summer Program', line: '', section: '' }] }), two)
    expect(polish).toBeUndefined()
  })

  it('drops lines in the first person, the second person, too long, or cut off', () => {
    const base = { from: [3], title: 'Debate Nationals', section: '' }
    for (const line of ['I earned third place.', 'You earned third place.', 'Earned third place and kept going ...', 'Earned third place. ' + 'x'.repeat(200)]) {
      const polish = parsePolish(answer({ summary: 'A debater.', entries: [{ ...base, line }] }), two)
      expect(polish?.entries ?? []).toHaveLength(0)
    }
  })

  it('the summary must be résumé style: no I, no you, no weaknesses', () => {
    const src = 'Robotics Club debate'
    expect(checkPolishedSummary('Student leader in robotics and debate.', src).ok).toBe(true)
    expect(checkPolishedSummary("You're someone who leads.", src).ok).toBe(false)
    expect(checkPolishedSummary('I lead robotics and debate.', src).ok).toBe(false)
    expect(checkPolishedSummary('Leads robotics but struggles with deadlines.', src).ok).toBe(false)
    expect(checkPolishedSummary('x'.repeat(400), src).ok).toBe(false)
  })

  it('drops a line that names the student', () => {
    const polish = parsePolish(answer({ summary: '', entries: [{ from: [3], title: 'Debate Nationals', line: 'Zara earned third place.', section: '' }] }), two)
    expect(polish).toBeUndefined()
  })
})

describe('T19.7 invented facts are rejected', () => {
  const source = 'State Science Fair Westlake High School. Built a volcano model with Thaper and friends. 1st place.'

  it('a year or number that is not in the entry', () => {
    expect(checkPolishedNote('Won the 2024 fair.', source).ok).toBe(false)
    expect(checkPolishedNote('Placed in the top 5.', source).ok).toBe(false)
    expect(checkPolishedNote('Earned 1st place.', source).ok).toBe(true)
  })

  it('a school, place or name that is not in the entry', () => {
    expect(checkPolishedNote('Represented Lincoln High School.', source).ok).toBe(false)
    expect(checkPolishedNote('Competed in Boston.', source).ok).toBe(false)
    expect(checkPolishedTitle('Harvard Science Fair', source).ok).toBe(false)
    expect(inventedFact('Built a model.', source, 'verb')).toBeUndefined()
  })

  it('an invented month name is refused too', () => {
    expect(checkPolishedNote('Won in May.', source).ok).toBe(false)
  })

  it('a spelling fix is accepted', () => {
    expect(checkPolishedNote('Built a volcano model with Thapar and friends.', source).ok).toBe(true)
    expect(checkPolishedTitle('State Science Fair', source).ok).toBe(true)
    expect(similarTitles('TYE Boot Camp', 'TiE Boot Camp')).toBe(true)
    expect(similarTitles('Scratch Summer Program', 'Debate Nationals')).toBe(false)
  })
})

describe('T19.8 the route', () => {
  beforeEach(() => setStoreForTests(memoryStore()))

  function req(token: string | undefined, body: unknown): IncomingMessage {
    const r = Readable.from([JSON.stringify(body)]) as unknown as IncomingMessage
    r.method = 'POST'
    r.headers = token ? { authorization: `Bearer ${token}` } : {}
    return r
  }
  function res(): ServerResponse & { sent: { status: number; body: Record<string, unknown> } } {
    const r = {
      statusCode: 200,
      setHeader() {},
      end(text: string) {
        r.sent = { status: r.statusCode, body: JSON.parse(text) }
      },
      sent: { status: 0, body: {} },
    }
    return r as unknown as ServerResponse & { sent: { status: number; body: Record<string, unknown> } }
  }

  it('needs a sign-in', async () => {
    const out = res()
    await handler(req(undefined, request([item()])), out)
    expect(out.sent.status).toBe(401)
  })

  it('answers in MOCK with no key, labelled, and charges 3 credits once', async () => {
    const store = memoryStore()
    setStoreForTests(store)
    const { token, user } = await signIn(store, 'p@example.com')
    const out = res()
    await handler(req(token, request([item({ id: 'a' }), item({ id: 'b', title: 'robotics club' })])), out)
    expect(out.sent.status).toBe(200)
    expect(out.sent.body.mock).toBe(true)
    const polish = out.sent.body.polish as { summary: string; entries: { sourceIds: string[]; note: string }[] }
    expect(polish.summary).toMatch(/^MOCK/)
    expect(polish.entries).toHaveLength(1)
    expect(polish.entries[0].sourceIds).toEqual(['a', 'b'])
    expect((await getCreditsFor(store, user, Date.now())).used).toBe(3)
  })

  it('the Me summary still works on the same route', async () => {
    const store = memoryStore()
    setStoreForTests(store)
    const { token } = await signIn(store, 'p@example.com')
    const out = res()
    await handler(req(token, { goal: '', achievements: [item()] }), out)
    expect(out.sent.status).toBe(200)
    expect(out.sent.body.summary).toBeDefined()
  })

  it('reads only the words: extra fields (photos, email, headshot) are never passed on', () => {
    const cleaned = checkPolishRequest({
      ...request([{ ...item(), photo: 'BASE64', email: 'a@b.com' } as AchievementSummary]),
      headshot: 'BASE64',
      email: 'a@b.com',
      phone: '555',
    })
    const text = JSON.stringify(cleaned)
    expect(text).not.toMatch(/BASE64|a@b\.com|555|headshot/)
    expect(polishPrompt(cleaned!)).not.toMatch(/BASE64|a@b\.com/)
  })

  it('refuses a request that is not shaped right', async () => {
    expect(await polishResume({ mode: 'resume', name: 1 })).toMatchObject({ ok: false })
    expect(await polishResume(request([]))).toMatchObject({ ok: false })
  })

  it('a real-model answer is checked: a made-up fact leaves that entry out', async () => {
    const callText = async () =>
      answer({ summary: 'Robotics club member.', entries: [{ from: [1], title: 'Robotics Club', line: 'Won the 2031 world cup.', section: '' }] })
    const result = await polishResume(request([item({ id: 'a' })]), { apiKey: 'test', callText })
    expect(result.ok && result.polish.entries).toEqual([])
    expect(result.ok && result.polish.summary).toBe('Robotics club member.')
  })

  it('mock merges the same title and says it is a sample', () => {
    expect(mockPolish(request([item({ id: 'a' }), item({ id: 'b' }), item({ id: 'c', title: 'Debate' })])).entries.map((e) => e.sourceIds)).toEqual([['a', 'b'], ['c']])
  })
})

describe('T19.9 stored polish', () => {
  function achievement(over: Partial<Achievement>): Achievement {
    return { id: 'a1', title: 'Robotics', date: '2025-05-10', category: 'School', note: 'original words', organisation: '', role: '', result: '', createdAt: 1, updatedAt: 100, ...over }
  }
  const polishFor = (a: Achievement): SavedPolish => ({
    writtenAt: 1,
    summary: 'Robotics student.',
    entries: [{ sourceIds: [a.id], sourceUpdatedAt: { [a.id]: a.updatedAt }, title: 'Robotics Club', note: 'Built robots.', section: '' }],
  })
  const baseInput = (achievements: Achievement[], polish?: SavedPolish): ResumeInput => ({
    achievements, rankings: new Map(), goal: '', goalFirst: true, fallbackName: 'Ari', showPhoto: false, includeBeforeHighSchool: false, polish, categoryOrder: [...STARTER_CATEGORIES],
  })

  it('is used while the achievement is unchanged', () => {
    const a = achievement({})
    const entry = planResume(baseInput([a], polishFor(a))).model.sections[0].entries[0]
    expect(entry.title).toBe('Robotics Club')
    expect(entry.note).toBe('Built robots.')
  })

  it('an edited achievement is "changed since polish" and uses the original wording', () => {
    const a = achievement({})
    const polish = polishFor(a)
    const edited = { ...a, updatedAt: 200, note: 'new words' }
    expect(changedSincePolish([edited], polish)).toBe(1)
    const entry = planResume(baseInput([edited], polish)).model.sections[0].entries[0]
    expect(entry.title).toBe('Robotics')
    expect(entry.note).toBe('new words')
    expect(changedSincePolish([a], polish)).toBe(0)
  })

  it('a deleted achievement drops its polished entry', () => {
    const a = achievement({})
    expect(planResume(baseInput([], polishFor(a))).model.sections).toEqual([])
  })

  it('the draft keeps everything by default and an undone line is not stored', () => {
    const a = achievement({})
    const b = achievement({ id: 'a2', title: 'Debate' })
    const draft = buildDraft({ summary: 'Student.', entries: [{ sourceIds: ['a1'], title: 'Robotics Club', note: 'Built robots.', section: '' }, { sourceIds: ['a2'], title: 'Debate Team', note: 'Spoke.', section: '' }] }, [a, b], false)
    expect(draft.entries.every((d) => d.use)).toBe(true)
    draft.entries[1].use = false
    const saved = savedFromDraft(draft, 5)
    expect(saved.entries.map((e) => e.title)).toEqual(['Robotics Club'])
    draft.useSummary = false
    expect(savedFromDraft(draft, 5).summary).toBe('')
  })

  it('backup format 5 round-trips it, older formats still restore, and Delete everything removes it', async () => {
    expect(BACKUP_FORMAT).toBeGreaterThanOrEqual(5) // 6 came with the Helper
    await deleteEverything()
    const a = achievement({})
    await db.achievements.put(a)
    await savePolish(polishFor(a))
    const zip = await buildBackup()
    await deleteEverything()
    expect(await getSavedPolish()).toBeUndefined()
    await restoreBackup(zip)
    expect(await getSavedPolish()).toEqual(polishFor(a))
    await deleteEverything()
    expect(await getSavedPolish()).toBeUndefined()

    for (const format of [1, 2, 3, 4]) {
      const manifest = { app: 'trophy-case', format, exportedAt: 'x', achievements: [{ ...a, id: `old${format}` }], photos: [] }
      const old = zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) })
      await restoreBackup(new Blob([old as BlobPart]))
    }
    expect(await db.achievements.count()).toBe(4)
    expect(await getSavedPolish()).toBeUndefined()
  })

  it('a damaged polish block in a backup is ignored', async () => {
    await deleteEverything()
    const manifest = { app: 'trophy-case', format: 5, exportedAt: 'x', achievements: [], photos: [], resumePolish: { entries: 'nope' } }
    await restoreBackup(new Blob([zipSync({ 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) }) as BlobPart]))
    expect(await getSavedPolish()).toBeUndefined()
  })
})
