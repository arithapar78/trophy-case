// Polish with AI's call to the model. The thinking-off, forced-tool and retry
// rules live in aiCall.ts and are shared by every AI feature.

import { realAskOnce, type ModelAnswer, type ToolSchema } from './aiCall.js'

export type PolishCallResult = ModelAnswer

export type CallPolish = (prompt: string, maxTokens: number, schema: 'entries' | 'summary') => Promise<PolishCallResult>

const ENTRY_SCHEMA: ToolSchema = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          from: { type: 'array', items: { type: 'integer' } },
          title: { type: 'string' },
          line: { type: 'string' },
          section: { type: 'string' },
        },
        required: ['from', 'title', 'line', 'section'],
      },
    },
  },
  required: ['summary', 'entries'],
}

const SUMMARY_SCHEMA: ToolSchema = {
  type: 'object',
  properties: { summary: { type: 'string' } },
  required: ['summary'],
}

// No retry here: resumePolish retries a cut-off batch as two smaller ones.
export async function realPolishCall(apiKey: string): Promise<CallPolish> {
  const ask = await realAskOnce(apiKey)
  return (prompt, maxTokens, which) => ask(prompt, maxTokens, which === 'summary' ? SUMMARY_SCHEMA : ENTRY_SCHEMA)
}
