// Phase 20, Feature 39.8: the courses a student has taken or plans to take,
// and their AP scores. One row per course, kept on the device.

import { liveQuery } from 'dexie'
import { db } from './db'
import { newId } from './ids'
import { MAX_COURSES, validateCourse } from './validation'
import type { Course, CourseLevel } from './helperTypes'

export type SaveCourseResult = { ok: true; course: Course } | { ok: false; errors: Record<string, string> }

// Adds a course (no id given) or changes one (its id given).
export async function saveCourse(raw: unknown, id?: string): Promise<SaveCourseResult> {
  if (id === undefined && (await db.courses.count()) >= MAX_COURSES) {
    return { ok: false, errors: { name: `That is ${MAX_COURSES} courses, which is the most the Helper keeps. Remove one first.` } }
  }
  const result = validateCourse(raw, id ?? newId())
  if (!result.ok) return result
  await db.courses.put(result.value)
  return { ok: true, course: result.value }
}

export async function removeCourse(id: string): Promise<void> {
  await db.courses.delete(id)
}

// Oldest grade first, then by name, so the list reads like a transcript.
export function sortCourses(courses: Course[]): Course[] {
  return [...courses].sort((a, b) => a.gradeYear - b.gradeYear || a.name.localeCompare(b.name))
}

export function watchCourses(onChange: (courses: Course[]) => void): () => void {
  const sub = liveQuery(() => db.courses.toArray()).subscribe({ next: (c) => onChange(sortCourses(c)), error: () => undefined })
  return () => sub.unsubscribe()
}

const ADVANCED: readonly CourseLevel[] = ['ap', 'ib-hl', 'ib-sl', 'dual-enrollment', 'a-level']

export interface CourseCounts {
  total: number
  taken: number
  planned: number
  advancedTaken: number // AP, IB, dual enrollment or A-level, already taken or under way
  apTaken: number
  apPlanned: number
  apScores: number[]
}

export function countCourses(courses: Course[]): CourseCounts {
  const taken = courses.filter((c) => !c.planned)
  return {
    total: courses.length,
    taken: taken.length,
    planned: courses.length - taken.length,
    advancedTaken: taken.filter((c) => ADVANCED.includes(c.level)).length,
    apTaken: taken.filter((c) => c.level === 'ap').length,
    apPlanned: courses.filter((c) => c.planned && c.level === 'ap').length,
    apScores: taken.flatMap((c) => (c.level === 'ap' && c.apScore !== undefined ? [c.apScore] : [])),
  }
}
