import { useEffect, useState } from 'react'
import { useAccount } from '../lib/account'
import { getResumeDetails, saveResumeDetails } from '../lib/resumeDetails'
import {
  EMPTY_RESUME_DETAILS,
  RESUME_LIMITS,
  emailToPrefill,
  validateResumeDetails,
  type ResumeDetailErrors,
  type ResumeDetails,
} from '../lib/validation'

interface Props {
  // Tells the page the details changed, so the résumé export uses them.
  onSaved?: (details: ResumeDetails) => void
  // Lets the page open the block (for example from the checklist).
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const FIELDS: { key: keyof ResumeDetails; label: string; type?: string; inputMode?: 'email' | 'tel' | 'numeric'; autoComplete?: string }[] = [
  { key: 'fullName', label: 'Full name', autoComplete: 'name' },
  { key: 'email', label: 'Email', type: 'email', inputMode: 'email', autoComplete: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  { key: 'location', label: 'City and state' },
  { key: 'school', label: 'School' },
  { key: 'gradYear', label: 'Graduation year', inputMode: 'numeric' },
  { key: 'headline', label: 'Short headline' },
]

// The optional "Résumé details" block. Everything is optional and stays on
// this phone.
export default function ResumeDetailsForm({ onSaved, open, onOpenChange }: Props) {
  const { user } = useAccount()
  const [values, setValues] = useState<ResumeDetails>(EMPTY_RESUME_DETAILS)
  const [errors, setErrors] = useState<ResumeDetailErrors>({})
  const [loaded, setLoaded] = useState(false)
  const [hadSaved, setHadSaved] = useState(false)
  const [note, setNote] = useState<string>()

  useEffect(() => {
    void getResumeDetails().then((saved) => {
      setValues(saved ?? EMPTY_RESUME_DETAILS)
      setHadSaved(saved !== undefined)
      setLoaded(true)
    })
  }, [])

  // Offer the account's email only while nothing has been saved, and never
  // over something the user typed.
  const prefill = loaded && !hadSaved && !values.email ? emailToPrefill(undefined, user?.email) : ''
  useEffect(() => {
    if (prefill) setValues((v) => (v.email ? v : { ...v, email: prefill }))
  }, [prefill])

  async function save() {
    setNote(undefined)
    const result = validateResumeDetails(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setValues(result.value)
    await saveResumeDetails(result.value)
    setHadSaved(true)
    onSaved?.(result.value)
    setNote('Saved on this phone.')
  }

  return (
    <details
      className="mt-5 rounded-2xl ring-1 ring-ink/10"
      data-testid="resume-details"
      open={open}
      onToggle={(e) => onOpenChange?.(e.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold">Résumé details (optional)</summary>
      <form
        noValidate
        className="flex flex-col gap-3 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <p className="text-sm text-ink/60">Used only for the heading of your résumé. Stays on this phone.</p>
        {FIELDS.map((f) => {
          const max = f.key in RESUME_LIMITS ? RESUME_LIMITS[f.key as keyof typeof RESUME_LIMITS] : 4
          return (
            <label key={f.key} className="flex flex-col gap-1 text-sm font-medium">
              {f.label}
              <input
                type={f.type ?? 'text'}
                inputMode={f.inputMode}
                autoComplete={f.autoComplete}
                maxLength={max + 20}
                value={values[f.key]}
                data-testid={`resume-${f.key}`}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                className="min-h-11 rounded-xl bg-surface px-3 text-base font-normal ring-1 ring-ink/15"
                aria-invalid={errors[f.key] ? true : undefined}
              />
              {f.key === 'email' && !hadSaved && values.email && !errors.email && (
                <span className="text-xs font-normal text-ink/60" data-testid="resume-email-hint">
                  Not saved yet. This is your account email. Tap Save details to put it on your résumé.
                </span>
              )}
              {errors[f.key] && (
                <span className="text-sm font-normal text-red-600" role="alert">
                  {errors[f.key]}
                </span>
              )}
            </label>
          )
        })}
        <button type="submit" data-testid="resume-save" className="min-h-11 rounded-2xl bg-accent px-4 text-sm font-semibold text-white shadow-card active:scale-[0.98]">
          Save details
        </button>
        {note && (
          <p className="text-sm text-ink/60" role="status" data-testid="resume-saved">
            {note}
          </p>
        )}
      </form>
    </details>
  )
}
