import { useEffect, useState } from 'react'
import HelperAp from './HelperAp'
import HelperColleges from './HelperColleges'
import HelperEssay from './HelperEssay'
import HelperNext from './HelperNext'
import HelperTests from './HelperTests'
import HelperActivities from './HelperActivities'
import HelperContext from './HelperContext'
import HelperCourses from './HelperCourses'
import HelperHome from './HelperHome'
import HelperIntake from './HelperIntake'
import PlanPopup from './PlanPopup'
import { fetchConfig } from '../lib/account'
import { currentChild, isUnder13 } from '../lib/family'
import { hasSeenPlan, helperIsOpen, markPlanSeen } from '../lib/helperPlan'

// The High School Helper tab (Phase 20): the plan popup and its switch, the
// intake, and Helper settings. The college list and the rest come in later steps.
export default function HelperView({ onOpenSettings }: { onOpenSettings: () => void }) {
  // Off until the server says otherwise, so an offline phone just gets the beta.
  const [paywallEnabled, setPaywallEnabled] = useState(false)
  const [popupOpen, setPopupOpen] = useState(() => !hasSeenPlan())
  // null: showing the home screen. Otherwise the intake, from step n.
  const [intake, setIntake] = useState<{ mode: 'first' | 'edit'; step: number } | null>(null)
  // Part 2 panels: courses, activities, the optional state question.
  const [panel, setPanel] = useState<'courses' | 'activities' | 'context' | 'colleges' | 'next' | 'tests' | 'ap' | 'essay' | null>(null)
  // A child's profile under 13 never opens the Helper; it is for 13 and over.
  const child = currentChild()
  const tooYoung = child !== undefined && isUnder13(child)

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
      {tooYoung ? (
        <div className="rounded-2xl bg-ink/[0.03] p-4 ring-1 ring-ink/10" data-testid="helper-too-young">
          <p className="text-sm font-medium">High School Helper is for 13 and over.</p>
        </div>
      ) : open ? (
        intake ? (
          <HelperIntake
            key={`${intake.mode}-${intake.step}`}
            mode={intake.mode}
            startStep={intake.step}
            onClose={() => setIntake(null)}
          />
        ) : panel === 'courses' ? (
          <HelperCourses onClose={() => setPanel(null)} onOpenSettings={onOpenSettings} />
        ) : panel === 'activities' ? (
          <HelperActivities onClose={() => setPanel(null)} />
        ) : panel === 'next' ? (
          <HelperNext onClose={() => setPanel(null)} />
        ) : panel === 'tests' ? (
          <HelperTests onClose={() => setPanel(null)} />
        ) : panel === 'ap' ? (
          <HelperAp onClose={() => setPanel(null)} />
        ) : panel === 'essay' ? (
          <HelperEssay onClose={() => setPanel(null)} />
        ) : panel === 'colleges' ? (
          <HelperColleges onClose={() => setPanel(null)} />
        ) : panel === 'context' ? (
          <HelperContext onClose={() => setPanel(null)} />
        ) : (
          <HelperHome onStart={() => setIntake({ mode: 'first', step: 0 })} onEdit={(step) => setIntake({ mode: 'edit', step })} onOpenPanel={setPanel} />
        )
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
