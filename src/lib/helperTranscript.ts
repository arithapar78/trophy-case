// Phase 20, Feature 39.9: the phone's side of the transcript read. A photo is
// shrunk to about 1024 px like every photo sent to the AI; a PDF is sent as it
// is if it is small. Nothing here runs unless the student tapped the button,
// and nothing is stored: the answer is a list for the student to confirm.

import { AiUnavailableError, postAi, toBase64 } from './aiClient'
import type { TranscriptCourseDraft, TranscriptRequest, TranscriptResponse } from './aiTypes'
import { MAX_PDF_BASE64_LENGTH } from './aiTypes'
import { todayISO } from './dates'
import { prepareForStorage } from './photos'

const SEND_SIDE = 1024
const JPEG_QUALITY = 0.8
// Base64 is a third bigger than the file, so this is the biggest PDF that fits.
export const MAX_PDF_BYTES = Math.floor((MAX_PDF_BASE64_LENGTH * 3) / 4)

const WARNED_KEY = 'trophy-case.transcript-warned'

export const TRANSCRIPT_WARNING =
  "Your transcript photo or PDF is sent to Anthropic's AI so it can list your courses. It may show your name and grades. The Helper only keeps the course names, the year and the level, and the file is not stored by this app or by the AI function. Tip: cover or crop out your name and student ID before you take the photo."

export function hasSeenTranscriptWarning(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    return storage.getItem(WARNED_KEY) === '1'
  } catch {
    return false
  }
}

export function markTranscriptWarningSeen(storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(WARNED_KEY, '1')
  } catch {
    // Storage blocked: the warning just shows again.
  }
}

export type TranscriptFileCheck = { ok: true; kind: 'image' | 'pdf' } | { ok: false; message: string }

export function checkTranscriptFile(file: { type: string; size: number }): TranscriptFileCheck {
  if (file.type === 'application/pdf') {
    if (file.size > MAX_PDF_BYTES) return { ok: false, message: 'That PDF is too big to send. Take a photo of the page instead.' }
    return { ok: true, kind: 'pdf' }
  }
  if (file.type.startsWith('image/')) return { ok: true, kind: 'image' }
  return { ok: false, message: 'Pick a photo or a PDF of your transcript.' }
}

export async function readTranscriptWithAi(file: File): Promise<{ courses: TranscriptCourseDraft[]; mock: boolean }> {
  const checked = checkTranscriptFile(file)
  if (!checked.ok) throw new AiUnavailableError(checked.message)
  const blob = checked.kind === 'image' ? (await prepareForStorage(file, SEND_SIDE, JPEG_QUALITY)).blob : file
  const body: TranscriptRequest = { mode: 'transcript', fileBase64: await toBase64(blob), fileKind: checked.kind, today: todayISO() }
  const result = await postAi<TranscriptResponse>('/api/read-photo', body)
  if (!result.ok) throw new AiUnavailableError(result.message)
  return { courses: result.courses, mock: result.mock }
}
