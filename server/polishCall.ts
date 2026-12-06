// The real call to the model for Polish with AI.
//
// Two things a plain "reply with JSON" call got wrong on real data:
// 1. This model "thinks" before it answers, and the thinking used up the
//    whole token budget, so the visible answer came back empty. Thinking is
//    switched off here: rewording a line does not need it.
// 2. Free text can come back with fences or chatter around the JSON. A forced
//    tool call makes the model hand back the answer as a structured object.
//
// The tool result is turned back into JSON text so the same careful parser
// (and the same tests) handle every kind of answer.

import { AI_MODEL } from './model.js'

export interface PolishCallResult {
  text: string
  // True when the model ran out of room before it finished.
  truncated: boolean
}

export type CallPolish = (prompt: string, maxTokens: number, schema: 'entries' | 'summary') => Promise<PolishCallResult>

// A type alias, not an interface: the SDK's schema type wants an index signature.
type ToolSchema = {
  type: 'object'
  properties: Record<string, unknown>
  required: string[]
}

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

// Loaded only when there is a real key, so MOCK mode never imports the SDK.
export async function realPolishCall(apiKey: string): Promise<CallPolish> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey })
  return async (prompt, maxTokens, schema) => {
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: maxTokens,
      thinking: { type: 'disabled' },
      tools: [
        {
          name: 'submit_resume_text',
          description: 'Submit the finished résumé text.',
          input_schema: schema === 'summary' ? SUMMARY_SCHEMA : ENTRY_SCHEMA,
        },
      ],
      tool_choice: { type: 'tool', name: 'submit_resume_text' },
      messages: [{ role: 'user', content: prompt }],
    })
    const tool = response.content.find((block) => block.type === 'tool_use')
    const text = tool && tool.type === 'tool_use' ? JSON.stringify(tool.input) : response.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
    return { text, truncated: response.stop_reason === 'max_tokens' }
  }
}
