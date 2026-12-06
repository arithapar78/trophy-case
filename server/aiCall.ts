// The one place the app asks the model for text or JSON.
//
// Why this exists: claude-haiku-5-5 "thinks" before it answers, and the
// thinking counts against max_tokens. On a long timeline it used the whole
// budget and the visible answer was empty, which the app then reported as
// "the answer came back muddled". So here:
//   - thinking is switched off (rewording and ranking do not need it);
//   - features that return JSON ask through a forced tool call, so the model
//     hands back a structured object instead of free text;
//   - an empty answer, or one cut off at max_tokens, is retried once with
//     more room instead of being passed on as a failure.

import { AI_MODEL } from './model.js'

// A type alias, not an interface: the SDK's schema type wants an index signature.
export type ToolSchema = {
  type: 'object'
  properties: Record<string, unknown>
  required: string[]
}

export interface ModelAnswer {
  text: string
  // True when the model ran out of room before it finished.
  truncated: boolean
}

// One request to the model, no retries.
export type AskOnce = (prompt: string, maxTokens: number, schema?: ToolSchema) => Promise<ModelAnswer>

// What the feature code calls. With a schema the answer is JSON text.
export type CallText = (prompt: string, maxTokens?: number, schema?: ToolSchema) => Promise<string>

export const MAX_RETRY_TOKENS = 8000

// Loaded only when there is a real key, so MOCK mode never imports the SDK.
export async function realAskOnce(apiKey: string): Promise<AskOnce> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey })
  return async (prompt, maxTokens, schema) => {
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: maxTokens,
      thinking: { type: 'disabled' },
      ...(schema
        ? {
            tools: [{ name: 'submit_answer', description: 'Submit the finished answer.', input_schema: schema }],
            tool_choice: { type: 'tool' as const, name: 'submit_answer' },
          }
        : {}),
      messages: [{ role: 'user', content: prompt }],
    })
    const tool = response.content.find((block) => block.type === 'tool_use')
    const text = tool && tool.type === 'tool_use' ? JSON.stringify(tool.input) : response.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
    return { text, truncated: response.stop_reason === 'max_tokens' }
  }
}

// Wraps one request with the retry rule. Pure, so tests drive it with a fake.
// Empty or cut off: ask once more with double the room. Still cut off but
// with something in it: hand it on (the parsers keep what arrived). Still
// empty: throw, so the feature shows its "couldn't ... right now" message
// and the route does not charge credits.
export function withRetry(ask: AskOnce): CallText {
  return async (prompt, maxTokens = 1500, schema) => {
    let budget = maxTokens
    let last: ModelAnswer = { text: '', truncated: false }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      last = await ask(prompt, budget, schema)
      if (last.text.trim() && !last.truncated) return last.text
      budget = Math.min(budget * 2, MAX_RETRY_TOKENS)
    }
    if (last.text.trim()) return last.text
    throw new Error('The model sent back an empty answer.')
  }
}

export async function realCallText(apiKey: string): Promise<CallText> {
  return withRetry(await realAskOnce(apiKey))
}
