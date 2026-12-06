import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Vercel fails the whole deploy if vercel.json names a function file that
// does not exist, so a rename must not go unnoticed.
describe('vercel.json function limits', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { functions?: Record<string, { maxDuration?: number }> }

  it('every AI route has an explicit time limit, and each file exists', () => {
    const ai = ['summary', 'rank', 'recommend', 'scout', 'read-photo'].map((n) => `api/${n}.ts`)
    for (const file of ai) {
      expect(existsSync(file), file).toBe(true)
      expect(config.functions?.[file]?.maxDuration, file).toBe(60)
    }
  })

  it('no entry points at a file that is gone', () => {
    for (const file of Object.keys(config.functions ?? {})) expect(existsSync(file), file).toBe(true)
  })
})
