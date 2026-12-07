// Phase 20, Feature 37: the plan popup's wording and the paywall switch.

import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import configHandler from '../../api/config'
import { helperPaywallEnabled } from '../../server/billing'
import {
  BETA_NOTE,
  HELPER_COMING_SOON,
  HELPER_INCLUDED,
  HELPER_PLAN_PRICE,
  hasSeenPlan,
  helperIsOpen,
  markPlanSeen,
} from '../../src/lib/helperPlan'

afterEach(() => {
  delete process.env.HSH_PAYWALL_ENABLED
})

async function configAnswer(): Promise<Record<string, unknown>> {
  let body: Record<string, unknown> = {}
  const res = {
    statusCode: 200,
    setHeader() {},
    end(text: string) {
      body = JSON.parse(text)
    },
  }
  await configHandler({} as IncomingMessage, res as unknown as ServerResponse)
  return body
}

describe('T20.4 the Helper paywall switch', () => {
  it('is off by default and the config says so', async () => {
    expect(helperPaywallEnabled()).toBe(false)
    expect(await configAnswer()).toMatchObject({ helperPaywall: { enabled: false } })
  })

  it('turns on with HSH_PAYWALL_ENABLED=1 or true, and nothing else', async () => {
    for (const on of ['1', 'true']) {
      process.env.HSH_PAYWALL_ENABLED = on
      expect(helperPaywallEnabled()).toBe(true)
      expect(await configAnswer()).toMatchObject({ helperPaywall: { enabled: true } })
    }
    process.env.HSH_PAYWALL_ENABLED = 'yes'
    expect(helperPaywallEnabled()).toBe(false)
  })

  it('is independent of ENABLE_PRO', async () => {
    process.env.ENABLE_PRO = '1'
    try {
      expect(helperPaywallEnabled()).toBe(false)
    } finally {
      delete process.env.ENABLE_PRO
    }
  })

  it('opens the Helper when off, and keeps it closed when on', () => {
    expect(helperIsOpen(false)).toBe(true)
    expect(helperIsOpen(true)).toBe(false)
  })
})

describe('T20.3 the popup wording', () => {
  it('shows $20/month, says free in beta, and marks mentor review as coming soon', () => {
    expect(HELPER_PLAN_PRICE).toBe('$20/month')
    expect(BETA_NOTE).toContain("won't be charged")
    expect(HELPER_COMING_SOON.toLowerCase()).toContain('mentor')
  })

  it('does not list mentor review as included', () => {
    const included = HELPER_INCLUDED.join(' ').toLowerCase()
    expect(included).not.toContain('mentor')
    expect(included).not.toContain('buddies')
  })

  it('lists the Helper and the AI features as included', () => {
    const included = HELPER_INCLUDED.join(' ')
    expect(included).toContain('High School Helper')
    expect(included).toContain('Scout')
  })

  it('remembers that the popup was seen', () => {
    const store = new Map<string, string>()
    const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    expect(hasSeenPlan(fake)).toBe(false)
    markPlanSeen(fake)
    expect(hasSeenPlan(fake)).toBe(true)
  })
})
