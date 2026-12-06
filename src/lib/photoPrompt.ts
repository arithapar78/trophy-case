// The friendly "Add a profile photo?" question (Phase 19, Feature 35).
//
// It is asked at most twice, ever: once after sign-in, and once more after
// three more achievements have been saved. Whatever the answer, it never
// comes back after that. Only this device remembers what was asked.

const STORAGE_KEY = 'trophy-case.photo-prompt'

// How many more achievements must be saved before the second ask.
export const SAVES_BEFORE_SECOND_ASK = 3

export interface PhotoPromptState {
  // How many times the person has answered "Maybe later" (0, 1 or 2).
  laterCount: number
  // How many achievements existed when they last said "Maybe later".
  countAtLater: number
  // True once a photo was added, whichever way.
  done: boolean
}

export const FRESH_PHOTO_PROMPT: PhotoPromptState = { laterCount: 0, countAtLater: 0, done: false }

export interface PhotoPromptSituation {
  state: PhotoPromptState
  signedIn: boolean
  // True while the age question is on screen (it only appears signed out).
  ageCheckOnScreen: boolean
  // True when the open profile belongs to a child under 13.
  childUnder13: boolean
  hasHeadshot: boolean
  achievementCount: number
}

export function shouldShowPhotoPrompt(s: PhotoPromptSituation): boolean {
  if (!s.signedIn || s.ageCheckOnScreen || s.childUnder13) return false
  if (s.hasHeadshot || s.state.done) return false
  if (s.state.laterCount === 0) return true
  if (s.state.laterCount === 1) return s.achievementCount - s.state.countAtLater >= SAVES_BEFORE_SECOND_ASK
  return false
}

export function answeredMaybeLater(state: PhotoPromptState, achievementCount: number): PhotoPromptState {
  return { ...state, laterCount: state.laterCount + 1, countAtLater: achievementCount }
}

export function answeredAddedPhoto(state: PhotoPromptState): PhotoPromptState {
  return { ...state, done: true }
}

export function readPhotoPrompt(): PhotoPromptState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return FRESH_PHOTO_PROMPT
    const parsed = JSON.parse(raw) as Partial<PhotoPromptState>
    return {
      laterCount: Number.isInteger(parsed.laterCount) ? Math.max(0, parsed.laterCount as number) : 0,
      countAtLater: Number.isInteger(parsed.countAtLater) ? Math.max(0, parsed.countAtLater as number) : 0,
      done: parsed.done === true,
    }
  } catch {
    return FRESH_PHOTO_PROMPT
  }
}

export function writePhotoPrompt(state: PhotoPromptState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Not saved: the question may be asked again. Better than a crash.
  }
}
