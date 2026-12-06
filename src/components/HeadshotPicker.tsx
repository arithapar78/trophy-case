import { useEffect, useRef, useState } from 'react'
import { getHeadshot, initialsOf, removeHeadshot, saveHeadshotFile } from '../lib/headshot'

interface Props {
  // Used for the initials shown when there is no photo.
  name: string
  // Called after the photo changes, so the page can redraw.
  onChange?: () => void
}

// The round picture at the top of the Me card, with Add / Change / Remove.
export default function HeadshotPicker({ name, onChange }: Props) {
  const [url, setUrl] = useState<string>()
  const [message, setMessage] = useState<string>()
  const [confirming, setConfirming] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function load() {
    const blob = await getHeadshot()
    setUrl((old) => {
      if (old) URL.revokeObjectURL(old)
      return blob ? URL.createObjectURL(blob) : undefined
    })
  }
  useEffect(() => {
    void load()
  }, [])

  async function picked(file: File | undefined) {
    if (!file) return
    setMessage(undefined)
    const result = await saveHeadshotFile(file)
    if (!result.ok) setMessage(result.message)
    await load()
    onChange?.()
  }

  async function remove() {
    await removeHeadshot()
    setConfirming(false)
    setMessage(undefined)
    await load()
    onChange?.()
  }

  const initials = initialsOf(name)
  const small = 'min-h-11 rounded-2xl px-4 text-sm font-semibold ring-1 ring-ink/15 active:bg-ink/5'

  return (
    <div className="flex items-center gap-4" data-testid="headshot">
      {url ? (
        <img src={url} alt="Your headshot" data-testid="headshot-image" className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-accent/40" />
      ) : (
        <div
          data-testid="headshot-placeholder"
          aria-label="No headshot yet"
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-ink/10 text-2xl font-bold text-ink/50"
        >
          {initials || (
            <svg viewBox="0 0 24 24" className="h-10 w-10 fill-current" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z" />
            </svg>
          )}
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {confirming ? (
          <div className="flex flex-col gap-2" role="alertdialog" aria-label="Remove headshot">
            <p className="text-sm">Remove your headshot from this phone?</p>
            <div className="flex gap-2">
              <button type="button" data-testid="headshot-remove-confirm" onClick={() => void remove()} className={`${small} flex-1 text-red-600`}>
                Remove
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={`${small} flex-1`}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button type="button" data-testid="headshot-pick" onClick={() => input.current?.click()} className={`${small} flex-1`}>
              {url ? 'Change' : 'Add photo'}
            </button>
            {url && (
              <button type="button" data-testid="headshot-remove" onClick={() => setConfirming(true)} className={`${small} flex-1`}>
                Remove
              </button>
            )}
          </div>
        )}
        {message && (
          <p className="text-sm text-red-600" role="alert" data-testid="headshot-error">
            {message}
          </p>
        )}
      </div>
      {/* The browser's own picker: on an iPhone it offers Photo Library, Take Photo and Browse. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        id="headshot-file"
        data-testid="headshot-input"
        onChange={(e) => {
          void picked(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
