// The shared model call: thinking-off answers that come back empty or cut off
// are retried, not reported as "muddled". See HANDOFF.md.

import { describe, expect, it, vi } from 'vitest'
import { withRetry, type AskOnce } from '../../server/aiCall'
import { rankAchievements, recommendNext } from '../../server/goalAdvice'
import { writeSummary } from '../../server/summary'
import type { AchievementSummary } from '../../src/lib/aiTypes'

function item(n: number): AchievementSummary {
  return { id: `id${n}`, title: `Debate ${n}`, category: 'School', date: '2025-05-10', note: '', organisation: '', role: '', result: '' }
}
const items = [item(1), item(2), item(3)]

describe('withRetry', () => {
  it('passes a good answer straight through, one request', async () => {
    const ask = vi.fn<AskOnce>(async () => ({ text: '{"ok":true}', truncated: false }))
    expect(await withRetry(ask)('p', 500)).toBe('{"ok":true}')
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('an empty answer (the thinking-ate-everything bug) is retried with double the room', async () => {
    const budgets: number[] = []
    const ask: AskOnce = async (_p, max) => {
      budgets.push(max)
      return budgets.length === 1 ? { text: '', truncated: true } : { text: '{"ok":true}', truncated: false }
    }
    expect(await withRetry(ask)('p', 900)).toBe('{"ok":true}')
    expect(budgets).toEqual([900, 1800])
  })

  it('a cut-off answer is retried; if it is still cut off but has content, the content is kept', async () => {
    const ask = vi.fn<AskOnce>(async () => ({ text: '{"ranks":[{"n":1,"rank":1,"reason":"ok"}', truncated: true }))
    expect(await withRetry(ask)('p', 500)).toContain('"ranks"')
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('empty twice throws, so the feature shows its "try again" message and nothing is charged', async () => {
    const ask = vi.fn<AskOnce>(async () => ({ text: '  ', truncated: true }))
    await expect(withRetry(ask)('p', 500)).rejects.toThrow(/empty/)
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('never asks for more than the ceiling', async () => {
    const budgets: number[] = []
    const ask: AskOnce = async (_p, max) => (budgets.push(max), { text: '', truncated: true })
    await expect(withRetry(ask)('p', 7000)).rejects.toThrow()
    expect(budgets).toEqual([7000, 8000])
  })

  it('passes the schema on to every attempt', async () => {
    const schema = { type: 'object' as const, properties: {}, required: [] }
    const seen: unknown[] = []
    const ask: AskOnce = async (_p, _m, s) => (seen.push(s), seen.length === 1 ? { text: '', truncated: true } : { text: '{}', truncated: false })
    await withRetry(ask)('p', 100, schema)
    expect(seen).toEqual([schema, schema])
  })
})

describe('the features no longer say "muddled" when the model sends nothing', () => {
  // A call that behaves like the real one after both attempts came back empty.
  const empty = async () => {
    throw new Error('The model sent back an empty answer.')
  }

  it('Me summary: a plain "couldn\'t" message, not "muddled"', async () => {
    const result = await writeSummary({ goal: '', achievements: items }, { apiKey: 'k', callText: empty })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.message).not.toMatch(/muddled/)
  })

  it('Ranked and Recommend fail cleanly too', async () => {
    const body = { goal: 'UCLA', achievements: items }
    expect(await rankAchievements(body, { apiKey: 'k', callText: empty })).toMatchObject({ ok: false })
    expect(await recommendNext(body, { apiKey: 'k', callText: empty })).toMatchObject({ ok: false })
  })

  it('each feature asks for a structured answer (a schema is passed)', async () => {
    const schemas: unknown[] = []
    const call = async (_p: string, _m?: number, s?: unknown) => (schemas.push(s), '')
    await writeSummary({ goal: '', achievements: items }, { apiKey: 'k', callText: call })
    await rankAchievements({ goal: 'UCLA', achievements: items }, { apiKey: 'k', callText: call })
    await recommendNext({ goal: 'UCLA', achievements: items }, { apiKey: 'k', callText: call })
    expect(schemas).toHaveLength(3)
    for (const s of schemas) expect(s).toMatchObject({ type: 'object' })
  })
})

describe('Scout and the photo read use the same retry', () => {
  const photoBody = { imageBase64: 'abc', today: '2026-12-06', categories: ['School', 'Other'] }
  const scoutBody = { goal: 'UCLA', achievements: items, history: [], message: 'What next?', today: '2026-12-06', categories: ['School', 'Other'] }

  it('withRetryRequest keeps the system prompt and messages, and doubles the budget on retry', async () => {
    const seen: { system?: string; cacheSystem?: boolean; maxTokens: number; messages: unknown }[] = []
    const ask = async (r: { system?: string; cacheSystem?: boolean; maxTokens: number; messages: unknown }) => {
      seen.push(r)
      return seen.length === 1 ? { text: '', truncated: true } : { text: 'hello', truncated: false }
    }
    const { withRetryRequest } = await import('../../server/aiCall')
    const messages = [{ role: 'user' as const, content: 'hi' }]
    expect(await withRetryRequest(ask)({ system: 'SYS', cacheSystem: true, messages, maxTokens: 1200 })).toBe('hello')
    expect(seen.map((r) => r.maxTokens)).toEqual([1200, 2400])
    expect(seen.every((r) => r.system === 'SYS' && r.cacheSystem === true && r.messages === messages)).toBe(true)
  })

  it('photo read: an empty answer is a plain failure (so no charge), not a blank "Achievement" draft', async () => {
    const { readPhoto } = await import('../../server/photoRead')
    const empty = async () => {
      throw new Error('The model sent back an empty answer.')
    }
    const result = await readPhoto(photoBody, { apiKey: 'k', callModel: empty })
    expect(result).toEqual({ ok: false, message: "The AI couldn't read that photo. Fill it in yourself this time." })
  })

  it('Scout: an empty answer is a plain message, and a reply with <save> and <changes> still parses', async () => {
    const { askScout } = await import('../../server/scout')
    const failed = await askScout(scoutBody, {
      apiKey: 'k',
      callChat: async () => {
        throw new Error('The model sent back an empty answer.')
      },
    })
    expect(failed).toEqual({ ok: false, message: "Scout couldn't answer just now. Check your signal and try again." })

    const good = await askScout(scoutBody, {
      apiKey: 'k',
      callChat: async () =>
        'Lead with your debate results.\n<save>{"title":"Debate Finals","category":"School","date":"2026-05-01","note":"Placed 2nd."}</save>\n<changes>[{"n":1,"field":"title","old":"Debate 1","new":"Debate Finals"}]</changes>',
    })
    expect(good.ok && good.reply).toMatch(/debate/i)
    expect(good.ok && good.proposed?.title).toBe('Debate Finals')
    expect(good.ok && good.changes?.length).toBe(1)
  })
})
