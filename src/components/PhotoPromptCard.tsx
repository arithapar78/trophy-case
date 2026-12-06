import { useRef, useState } from 'react'
import { saveHeadshotFile } from '../lib/headshot'

interface Props {
  onAdded: () => void
  onLater: () => void
}

// A card at the top of the screen. It pushes things down instead of
// covering them, so nothing is blocked.
export default function PhotoPromptCard({ onAdded, onLater }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string>()

  async function picked(file: File | undefined) {
    if (!file) return
    const result = await saveHeadshotFile(file)
    if (result.ok) onAdded()
    else setMessage(result.message)
  }

  return (
    <section data-testid="photo-prompt" aria-label="Profile photo" className="mb-4 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-ink/10">
      <p className="font-semibold">Add a profile photo?</p>
      <p className="mt-1 text-sm text-ink/60">It shows on your résumé and stays on this phone.</p>
      {message && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {message}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" data-testid="photo-prompt-add" onClick={() => input.current?.click()} className="min-h-11 flex-1 rounded-2xl bg-accent px-4 text-sm font-semibold text-white active:opacity-80">
          Add photo
        </button>
        <button type="button" data-testid="photo-prompt-later" onClick={onLater} className="min-h-11 flex-1 rounded-2xl px-4 text-sm font-semibold ring-1 ring-ink/15 active:bg-ink/5">
          Maybe later
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="photo-prompt-input"
        onChange={(e) => {
          void picked(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </section>
  )
}
