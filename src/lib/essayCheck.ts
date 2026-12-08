// Phase 20, Feature 41.6: essay feedback is words only. This turns away an
// answer that gives a score or a grade, or that is far too long to be
// feedback (which usually means it rewrote the essay).

export const MAX_FEEDBACK_LENGTH = 2500

const SCORE = /\b(\d+(\.\d+)?\s*(\/|out of)\s*(10|100|5|4|20)|score[d]?\s*(of|:)|grade[d]?\s*(of|:)|\b[A-F][+-]?\s+grade|rating:)/i

export function trimFeedback(text: string): string {
  return text.trim().slice(0, MAX_FEEDBACK_LENGTH)
}

export function essayFeedbackIsClean(text: string): boolean {
  return text.length > 0 && !SCORE.test(text)
}
