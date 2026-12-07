import { useEffect, useState } from 'react'
import { PrimaryButton, TextInput } from './HelperFields'
import { getHelperProfile, saveHelperProfile } from '../lib/helperProfile'
import { US_STATES } from '../lib/helperOptions'

// The one optional extra question. Only the state you live in, and only so
// the Helper can show in-state tuition. Nothing else is asked.
export default function HelperContext({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  // The box appears only once the saved answer is in it, so a quick typist
  // can never be overwritten by the late arrival of an empty one.
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    getHelperProfile().then((p) => {
      setState(p.stateLive ?? '')
      setLoaded(true)
    })
  }, [])

  async function save() {
    const current = await getHelperProfile()
    const next = { ...current, stateLive: state }
    const result = await saveHelperProfile(next)
    if (!result.ok) {
      setError(result.errors.stateLive ?? 'That did not save.')
      return
    }
    onClose()
  }

  return (
    <section className="flex flex-col gap-4" data-testid="helper-context" aria-labelledby="helper-context-title">
      <div>
        <h2 id="helper-context-title" className="text-xl font-semibold">Optional: where you live</h2>
        <p className="mt-1 text-sm text-ink/70">Totally optional. Why we ask: public colleges charge less to students from their own state, so we can show you the right price.</p>
      </div>
      {loaded && <TextInput id="stateLive" label="State you live in" list="helper-live-states" value={state} onChange={setState} error={error} />}
      <datalist id="helper-live-states">
        {US_STATES.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <p className="text-xs text-ink/60">We do not ask about first-generation status, family ties to a college, or citizenship, because nothing in the Helper uses them.</p>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} data-testid="helper-context-cancel" className="min-h-12 rounded-2xl px-4 font-medium text-ink/70 ring-1 ring-ink/15">Cancel</button>
        <PrimaryButton onClick={() => void save()} testId="helper-context-save">Save</PrimaryButton>
      </div>
    </section>
  )
}
