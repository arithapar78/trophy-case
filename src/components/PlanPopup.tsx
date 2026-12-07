import { useEffect } from 'react'
import CloseButton from './CloseButton'
import { BETA_NOTE, HELPER_COMING_SOON, HELPER_INCLUDED, HELPER_PLAN_PRICE } from '../lib/helperPlan'

// The plan popup. UI only: nothing here talks to Stripe or charges anyone.
export default function PlanPopup({ paywallEnabled, onClose }: { paywallEnabled: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="animate-fade fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-title"
        data-testid="plan-popup"
        className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-surface p-5 text-ink shadow-float ring-1 ring-ink/5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-accent-ink">Beta</p>
            <h2 id="plan-title" className="text-xl font-semibold">High School Helper</h2>
          </div>
          <CloseButton onClose={onClose} />
        </div>

        <p className="mt-2">
          <span className="text-3xl font-bold" data-testid="plan-price">{HELPER_PLAN_PRICE}</span>
        </p>
        <p className="mt-1 text-sm font-medium text-accent-ink" data-testid="plan-beta-note">{BETA_NOTE}</p>

        <h3 className="mt-4 text-sm font-semibold">Included</h3>
        <ul className="mt-2 flex flex-col gap-2" data-testid="plan-included">
          {HELPER_INCLUDED.map((line) => (
            <li key={line} className="flex gap-2 text-sm">
              <span aria-hidden="true" className="mt-0.5 text-accent-ink">✓</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-4 text-sm font-semibold">Coming soon</h3>
        <p className="mt-2 rounded-2xl bg-ink/[0.04] p-3 text-sm text-ink/70 ring-1 ring-ink/10" data-testid="plan-coming-soon">
          {HELPER_COMING_SOON}. Not available yet.
        </p>

        {paywallEnabled ? (
          <>
            <button
              type="button"
              disabled
              className="mt-5 min-h-12 w-full rounded-2xl bg-ink/15 px-4 font-semibold text-ink/50"
            >
              Subscribe
            </button>
            <p className="mt-2 text-center text-xs text-ink/60" data-testid="plan-billing-off">Billing isn't set up yet.</p>
          </>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="mt-5 min-h-12 w-full rounded-2xl bg-accent px-4 font-semibold text-white transition-transform active:scale-[0.98]"
          >
            Try it free during beta
          </button>
        )}
      </div>
    </div>
  )
}
