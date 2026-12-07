import { useEffect, useState } from 'react'
import PlanPopup from './PlanPopup'
import { fetchConfig } from '../lib/account'
import { hasSeenPlan, helperIsOpen, markPlanSeen } from '../lib/helperPlan'

// The High School Helper tab. Step (b) of Phase 20: the plan popup and its
// switch. The college data and the intake arrive in the next steps.
export default function HelperView() {
  // Off until the server says otherwise, so an offline phone just gets the beta.
  const [paywallEnabled, setPaywallEnabled] = useState(false)
  const [popupOpen, setPopupOpen] = useState(() => !hasSeenPlan())

  useEffect(() => {
    let alive = true
    fetchConfig().then(
      (c) => alive && setPaywallEnabled(Boolean(c.helperPaywall?.enabled)),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])

  function closePopup() {
    markPlanSeen()
    setPopupOpen(false)
  }

  const open = helperIsOpen(paywallEnabled)

  return (
    <div className="flex flex-col gap-3" data-testid="helper-view">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">High School Helper (beta)</h2>
        <button
          type="button"
          onClick={() => setPopupOpen(true)}
          className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-accent-ink ring-1 ring-accent/40 active:bg-accent/10"
        >
          About the plan
        </button>
      </div>
      {open ? (
        <div className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10" data-testid="helper-open">
          <p className="text-sm font-medium">Coming together step by step</p>
          <p className="mt-1 text-sm opacity-70">
            This is where your college list, what to work on next, and a plan for each year of high school will live.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10" data-testid="helper-locked">
          <p className="text-sm font-medium">The Helper is closed for now</p>
          <p className="mt-1 text-sm opacity-70">Billing isn't set up yet.</p>
        </div>
      )}
      {popupOpen && <PlanPopup paywallEnabled={paywallEnabled} onClose={closePopup} />}
    </div>
  )
}
