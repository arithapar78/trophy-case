// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  FRESH_PHOTO_PROMPT,
  answeredAddedPhoto,
  answeredMaybeLater,
  readPhotoPrompt,
  shouldShowPhotoPrompt,
  writePhotoPrompt,
  type PhotoPromptSituation,
} from '../../src/lib/photoPrompt'

const base: PhotoPromptSituation = {
  state: FRESH_PHOTO_PROMPT,
  signedIn: true,
  ageCheckOnScreen: false,
  childUnder13: false,
  hasHeadshot: false,
  achievementCount: 4,
}

describe('T19.10 the profile photo question', () => {
  it('is asked on the first open after sign-in', () => {
    expect(shouldShowPhotoPrompt(base)).toBe(true)
  })

  it('"Maybe later" hides it, and it returns after exactly 3 more saves', () => {
    const later = answeredMaybeLater(FRESH_PHOTO_PROMPT, 4)
    expect(shouldShowPhotoPrompt({ ...base, state: later, achievementCount: 4 })).toBe(false)
    expect(shouldShowPhotoPrompt({ ...base, state: later, achievementCount: 6 })).toBe(false)
    expect(shouldShowPhotoPrompt({ ...base, state: later, achievementCount: 7 })).toBe(true)
  })

  it('after the second "Maybe later" it is never asked again', () => {
    const twice = answeredMaybeLater(answeredMaybeLater(FRESH_PHOTO_PROMPT, 4), 7)
    expect(shouldShowPhotoPrompt({ ...base, state: twice, achievementCount: 100 })).toBe(false)
  })

  it('adding a photo ends the asking', () => {
    expect(shouldShowPhotoPrompt({ ...base, state: answeredAddedPhoto(FRESH_PHOTO_PROMPT) })).toBe(false)
    expect(shouldShowPhotoPrompt({ ...base, hasHeadshot: true })).toBe(false)
  })

  it('is blocked before sign-in, during the age check, and for a child under 13', () => {
    expect(shouldShowPhotoPrompt({ ...base, signedIn: false })).toBe(false)
    expect(shouldShowPhotoPrompt({ ...base, ageCheckOnScreen: true })).toBe(false)
    expect(shouldShowPhotoPrompt({ ...base, childUnder13: true })).toBe(false)
  })
})

describe('what the device remembers', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips, and rubbish falls back to "never asked"', () => {
    writePhotoPrompt({ laterCount: 1, countAtLater: 5, done: false })
    expect(readPhotoPrompt()).toEqual({ laterCount: 1, countAtLater: 5, done: false })
    localStorage.setItem('trophy-case.photo-prompt', '{nope')
    expect(readPhotoPrompt()).toEqual(FRESH_PHOTO_PROMPT)
  })
})
