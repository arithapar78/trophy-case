// Phase 20, Feature 41.5: which AP courses go with a student's intended
// majors, from a plain mapping we wrote. It never says a school offers a
// course: the student's own course list is the only source for that.

import type { Course } from './helperTypes'

interface Mapping {
  keywords: string[] // matched against the major, lower case
  aps: string[]
}

const MAPPINGS: Mapping[] = [
  { keywords: ['biology', 'pre-med', 'neuroscience', 'nursing', 'public health'], aps: ['AP Biology', 'AP Chemistry', 'AP Calculus AB or BC', 'AP Statistics'] },
  { keywords: ['chemistry'], aps: ['AP Chemistry', 'AP Calculus AB or BC', 'AP Physics 1', 'AP Biology'] },
  { keywords: ['physics', 'engineering'], aps: ['AP Calculus AB or BC', 'AP Physics 1', 'AP Physics C: Mechanics', 'AP Chemistry'] },
  { keywords: ['computer', 'data science'], aps: ['AP Computer Science A', 'AP Calculus AB or BC', 'AP Statistics', 'AP Computer Science Principles'] },
  { keywords: ['math'], aps: ['AP Calculus AB or BC', 'AP Statistics', 'AP Computer Science A', 'AP Physics C: Mechanics'] },
  { keywords: ['business', 'economics', 'finance', 'accounting', 'marketing'], aps: ['AP Microeconomics', 'AP Macroeconomics', 'AP Statistics', 'AP Calculus AB or BC'] },
  { keywords: ['psychology', 'sociology', 'education'], aps: ['AP Psychology', 'AP Statistics', 'AP English Language and Composition', 'AP Human Geography'] },
  { keywords: ['political', 'international', 'law', 'history'], aps: ['AP United States Government and Politics', 'AP United States History', 'AP World History: Modern', 'AP Comparative Government and Politics'] },
  { keywords: ['english', 'journalism', 'communications', 'philosophy'], aps: ['AP English Language and Composition', 'AP English Literature and Composition', 'AP United States History', 'AP European History'] },
  { keywords: ['art', 'design', 'architecture'], aps: ['AP Art and Design', 'AP Art History', 'AP English Language and Composition'] },
  { keywords: ['music', 'theatre', 'film'], aps: ['AP Music Theory', 'AP Art History', 'AP English Literature and Composition'] },
  { keywords: ['environmental'], aps: ['AP Environmental Science', 'AP Biology', 'AP Chemistry', 'AP Statistics'] },
  { keywords: ['language'], aps: ['AP Spanish Language and Culture', 'AP French Language and Culture', 'AP Chinese Language and Culture', 'AP Latin'] },
]

// For a student who is undecided or whose major is not in the list.
export const GENERAL_APS = ['AP English Language and Composition', 'AP Calculus AB or BC', 'AP Statistics', 'AP United States History']

export interface ApSuggestion {
  major: string // empty for the general list
  aps: { name: string; onYourList: boolean }[]
}

function onList(ap: string, courses: readonly Course[]): boolean {
  const core = ap.replace(/^AP /, '').toLowerCase()
  const first = core.split(/ or | and |:/)[0].trim()
  return courses.some((c) => c.level === 'ap' && c.name.toLowerCase().includes(first))
}

export function apSuggestions(majors: readonly string[], courses: readonly Course[]): ApSuggestion[] {
  const known = majors.filter((m) => m.trim() && m.trim().toLowerCase() !== 'undecided')
  const result: ApSuggestion[] = []
  for (const major of known) {
    const lower = major.toLowerCase()
    const mapping = MAPPINGS.find((m) => m.keywords.some((k) => lower.includes(k)))
    if (mapping) result.push({ major, aps: mapping.aps.map((name) => ({ name, onYourList: onList(name, courses) })) })
  }
  if (result.length === 0) result.push({ major: '', aps: GENERAL_APS.map((name) => ({ name, onYourList: onList(name, courses) })) })
  return result
}
