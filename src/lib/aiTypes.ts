// Shapes shared by the app (phone) and the AI function (server).

import type { Category } from './types.js'

// What the AI hands back: a draft the user can change before saving.
export interface PhotoDraft {
  title: string
  category: Category
  // "YYYY-MM-DD", or "" when the photo shows no readable date. The form then
  // asks for one instead of guessing.
  date: string
  note: string
}

export interface ReadPhotoRequest {
  // A JPEG, base64 encoded, already resized to about 1024 px.
  imageBase64: string
  // The phone's date, so a "recently" guess lands on the right day.
  today: string
  // The user's categories (Phase 9), so the AI picks from their list. The
  // server checks it and falls back to the starter list if it is missing.
  categories?: string[]
}

export type ReadPhotoResponse =
  | { ok: true; draft: PhotoDraft; mock: boolean }
  | { ok: false; message: string }

// About 1024 px of JPEG is 100 to 300 KB. Base64 adds a third. Anything
// past this was not resized and is refused.
export const MAX_IMAGE_BASE64_LENGTH = 1_500_000

// ---- Transcript read (Phase 20) ----
//
// The same route as the photo read, with mode "transcript". The student's
// transcript (a photo or a PDF) comes back as a list of courses to confirm.

export const MAX_PDF_BASE64_LENGTH = 3_000_000

export interface TranscriptRequest {
  mode: 'transcript'
  fileBase64: string
  fileKind: 'image' | 'pdf'
  today: string
}

// One course the AI found. The grade is empty when the transcript does not
// say which year it was taken, so the student picks it, never the AI.
export interface TranscriptCourseDraft {
  name: string
  gradeYear: number | null
  level: string // one of the course levels (checked on arrival)
}

export type TranscriptResponse =
  | { ok: true; courses: TranscriptCourseDraft[]; mock: boolean }
  | { ok: false; message: string }

// What the ranking and recommendation calls send: the goal plus the text
// of every achievement. Never photos.
export interface AchievementSummary {
  id: string
  title: string
  category: string
  date: string
  note: string
  organisation: string
  role: string
  result: string
}

export interface GoalRequest {
  goal: string
  achievements: AchievementSummary[]
}

export interface RankItem {
  id: string
  rank: number
  reason: string
}

export type RankResponse =
  | { ok: true; ranks: RankItem[]; mock: boolean }
  | { ok: false; message: string }

export interface SuggestionItem {
  title: string
  why: string
}

export type RecommendResponse =
  | { ok: true; suggestions: SuggestionItem[]; mock: boolean }
  | { ok: false; message: string }

export const MAX_ACHIEVEMENTS_PER_REQUEST = 500

// ---- Scout (Phase 7) ----
//
// Scout is the chat that already knows the goal and the achievements. Every
// message carries the goal, the words of every achievement, the recent
// conversation, and at most one attached file.

export type ScoutRole = 'user' | 'scout'

export interface ScoutTurn {
  role: ScoutRole
  text: string
}

// A file the user attached to one message. Sent once, saved nowhere.
export type AttachmentKind = 'image' | 'pdf' | 'text'

export interface ScoutAttachment {
  kind: AttachmentKind
  name: string
  // Images and PDFs: base64. Text files: the text itself.
  data: string
  // Only for images, so the model is told what it is looking at.
  mediaType?: string
}

export interface ScoutRequest {
  message: string
  goal: string
  achievements: AchievementSummary[]
  // Oldest first. The app sends only the recent part of the conversation.
  history: ScoutTurn[]
  today: string
  attachment?: ScoutAttachment
  // The user's categories (Phase 9), so an offered achievement uses one.
  categories?: string[]
}

// When Scout spots an achievement worth saving it offers one of these. It is
// only ever a suggestion: nothing reaches the database until the user taps
// Save. The fields match what the New achievement form would collect.
export interface ProposedAchievement {
  title: string
  category: Category
  // "" when Scout does not know it; the Save card asks for it.
  date: string
  note: string
  organisation: string
  role: string
  result: string
}

export type ScoutResponse =
  | { ok: true; reply: string; proposed?: ProposedAchievement; changes?: ProposedChange[]; mock: boolean }
  | { ok: false; message: string }

// A single proposed edit (Phase 11): change one field of one achievement.
// The model answers by the achievement's number in the prompt (1, 2, 3),
// never its id — the same reason as the ranking fix — and the server turns
// that number back into this id before the app sees it.
export type EditField = 'title' | 'note' | 'organisation' | 'role' | 'result' | 'category'

export interface ProposedChange {
  achievementId: string
  field: EditField
  // The value on the timeline when the suggestion was made, so the app can
  // tell whether the achievement was edited since (22.6).
  old: string
  new: string
}

// The most changes Scout may propose in one reply (22.4).
export const MAX_SCOUT_CHANGES = 50

// How much conversation travels with each message. Enough for Scout to
// follow a thread, small enough that a long chat does not grow the cost
// without limit.
export const SCOUT_HISTORY_TURNS = 12
export const MAX_SCOUT_MESSAGE_LENGTH = 2000

// Attachment caps, checked on the phone before anything is sent and again on
// the server. Base64 is about a third bigger than the file it encodes, so
// this is roughly a 3 MB file.
export const MAX_ATTACHMENT_BASE64_LENGTH = 4_500_000
export const MAX_ATTACHMENT_TEXT_LENGTH = 200_000

// ---- The Me tab summary (Phase 10) ----
//
// Who the student is, written from their achievements (and goal, if set).
// Text only, never photos.

export interface SummaryRequest {
  goal: string // may be empty
  achievements: AchievementSummary[]
}

export interface Strength {
  name: string // a few words, like "Stays with hard things"
  why: string // one sentence
  achievementIds: string[] // the achievements that show it
}

export interface ProfileSummary {
  text: string // a short paragraph in the second person
  strengths: Strength[] // 1 to 5
}

export type SummaryResponse =
  | { ok: true; summary: ProfileSummary; mock: boolean }
  | { ok: false; message: string }

export const MAX_STRENGTHS = 5

// ---- Résumé polish (Phase 19) ----
//
// Goes to the same /api/summary route as the Me summary, told apart by
// `mode`. Text only, never photos, never the headshot, never contact details.

export interface ResumePolishRequest {
  mode: 'resume'
  name: string // the name on the résumé, so the AI knows not to write another
  goal: string // may be empty
  categories: string[] // the user's category names, so a section can be one of theirs
  achievements: AchievementSummary[]
}

// One polished entry. It may stand for several achievements that were the same thing.
export interface PolishedAnswer {
  sourceIds: string[]
  title: string
  note: string
  section: string // empty means "the usual one for its category"
}

export interface ResumePolish {
  summary: string // 2 to 3 lines for the top of the résumé, or empty
  entries: PolishedAnswer[]
}

export type ResumePolishResponse =
  | { ok: true; polish: ResumePolish; mock: boolean }
  | { ok: false; message: string }

// ---- College list explanation (Phase 20, Feature 40.10) ----
//
// Goes to /api/summary with mode "helper". It sends only numbers and school
// names: no name, no school name, no email, no state, no achievement titles
// or notes, no photos. The AI explains numbers the formula already worked out;
// it never adds a school, a percentage or a tier.

export interface HelperExplainSchool {
  n: number // the AI answers by this number, never by name
  name: string // a college's own public name
  tier: 'reach' | 'target' | 'safety'
  range: string // "about 10 to 20%", already worked out by the app
  used: string[] // which inputs were used: "admissionRate", "sat", "act", "gpa", "rigor", "activities"
  notUsed: string[] // plain reasons something was left out
}

export interface HelperExplainStudent {
  gradYear?: number
  gpaScale?: string
  gpaUnweighted?: number
  gpaWeighted?: number
  satReadingWriting?: number
  satMath?: number
  actComposite?: number
  courses: number
  advancedCourses: number
  activitiesByTier: Record<'1' | '2' | '3' | '4', number>
  majors: string[]
}

export interface HelperExplainRequest {
  mode: 'helper'
  student: HelperExplainStudent
  schools: HelperExplainSchool[]
}

export const MAX_EXPLAIN_SCHOOLS = 20

export interface HelperExplanation {
  n: number
  text: string
}

export type HelperExplainResponse =
  | { ok: true; overview: string; explanations: HelperExplanation[]; mock: boolean }
  | { ok: false; message: string }

// ---- Essay feedback (Phase 20, Feature 41.6) ----
//
// Goes to /api/scout with mode "essay". Only the pasted text is sent.

export const MAX_ESSAY_LENGTH = 12_000

export interface EssayRequest {
  mode: 'essay'
  kind: 'essay' | 'idea'
  text: string
}

export type EssayResponse =
  | { ok: true; feedback: string; mock: boolean }
  | { ok: false; message: string }
