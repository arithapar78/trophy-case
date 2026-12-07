// Phase 20, Feature 37: what the High School Helper plan popup says, and the
// rule for when the Helper is open. Plain data and two tiny functions, so the
// wording can be tested and nothing in the popup can drift from it.

export const HELPER_PLAN_PRICE = '$20/month'

// What the plan includes today. Every line here must exist in the app.
export const HELPER_INCLUDED: string[] = [
  'High School Helper: a college list sorted into Reach, Target and Safety, with an honest range for each',
  'What to improve next, and a plan for each year of high school',
  'SAT, ACT and AP information, and a study plan for your test date',
  'Essay feedback',
  'The AI features: Scout, Ranked, your Me summary and résumé polish',
]

// Not built yet. The popup says "coming soon" and promises no date.
export const HELPER_COMING_SOON =
  'Review by high schoolers and high school mentors ("STEAM buddies") matched to your interests'

export const BETA_NOTE = "Free while Helper is in beta. You won't be charged."

const SEEN_KEY = 'trophy-case.helper-plan-seen'

export function hasSeenPlan(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    return storage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markPlanSeen(storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(SEEN_KEY, '1')
  } catch {
    // Storage blocked: the popup may show again, which is harmless.
  }
}

// With the paywall switch off the Helper is open to everyone (the beta).
// With it on, it stays closed until real billing exists.
export function helperIsOpen(paywallEnabled: boolean): boolean {
  return !paywallEnabled
}
