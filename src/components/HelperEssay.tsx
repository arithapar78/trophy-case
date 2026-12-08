import { useState } from 'react'
import { PrimaryButton, QuietButton, inputClass } from './HelperFields'
import { AiSignInRequiredError, AiUnavailableError } from '../lib/aiClient'
import { MAX_ESSAY_LENGTH } from '../lib/aiTypes'
import { askEssayFeedback } from '../lib/essayClient'

// Essay help (Phase 20, Feature 41.6). Written feedback only: no score, no
// grade, no rewrite. The text is sent only when you tap Send.
export default function HelperEssay({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<'essay' | 'idea'>('essay')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const [result, setResult] = useState<{ feedback: string; mock: boolean } | undefined>(undefined)

  async function send() {
    setBusy(true)
    setError(undefined)
    setResult(undefined)
    try {
      setResult(await askEssayFeedback(kind, text))
    } catch (err) {
      if (err instanceof AiSignInRequiredError) setError('Sign in (in Settings) to get feedback. Nothing was sent.')
      else if (err instanceof AiUnavailableError) setError(err.message)
      else setError("That didn't work. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3" data-testid="helper-essay">
      <QuietButton onClick={onClose} testId="essay-back">Back</QuietButton>
      <h3 className="text-base font-semibold">Essay help</h3>
      <p className="text-sm text-ink/70">Paste an essay or just an idea. You get written feedback only: no score, no grade, and no rewrite. It stays your voice.</p>
      <div className="flex gap-2" role="group" aria-label="What are you pasting">
        {(['essay', 'idea'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`essay-kind-${k}`} className={`min-h-11 flex-1 rounded-xl text-sm font-semibold ring-1 ${kind === k ? 'bg-accent text-white ring-accent' : 'bg-surface ring-ink/15'}`}>
            {k === 'essay' ? 'A draft' : 'An idea'}
          </button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_ESSAY_LENGTH))} rows={10} aria-label="Your essay or idea" data-testid="essay-text" className={`${inputClass} py-2`} placeholder="Paste here" />
      <p className="text-xs text-ink/60">When you tap Send, this text goes to the AI (Anthropic). It is not saved by the app or the server. {text.length.toLocaleString('en-US')} of {MAX_ESSAY_LENGTH.toLocaleString('en-US')} characters.</p>
      <PrimaryButton onClick={send} disabled={busy || text.trim().length === 0} testId="essay-send">{busy ? 'Reading…' : 'Send'}</PrimaryButton>
      {error && <p role="alert" className="text-sm text-red-700" data-testid="essay-error">{error}</p>}
      {result && (
        <div className="rounded-2xl bg-surface p-4 ring-1 ring-ink/15" data-testid="essay-feedback">
          <p className="whitespace-pre-wrap text-sm">{result.feedback}</p>
          <p className="mt-2 text-xs text-ink/60">AI feedback. It can be wrong, and the essay is yours.</p>
        </div>
      )}
    </div>
  )
}
