import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('tests never call the real AI', () => {
  it('unit tests run with no Anthropic key, even if the shell has one', () => {
    expect(process.env.ANTHROPIC_API_KEY).toBeUndefined()
  })

  it('both Playwright servers are started with FORCE_MOCK_AI', () => {
    const config = readFileSync('playwright.config.ts', 'utf8')
    expect(config.match(/FORCE_MOCK_AI: '1'/g)).toHaveLength(2)
  })

  it('the local server drops the key when FORCE_MOCK_AI is set', () => {
    const vite = readFileSync('vite.config.ts', 'utf8')
    expect(vite).toMatch(/if \(process\.env\.FORCE_MOCK_AI\) \{[\s\S]*delete process\.env\.ANTHROPIC_API_KEY/)
  })
})
