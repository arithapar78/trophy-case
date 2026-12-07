import { useEffect, useState } from 'react'
import HelperTranscript from './HelperTranscript'
import { ChoiceGroup, PrimaryButton, QuietButton, TextInput } from './HelperFields'
import { removeCourse, saveCourse, watchCourses } from '../lib/helperCourses'
import type { Option } from '../lib/helperOptions'
import { COURSE_LEVELS, type Course, type CourseLevel } from '../lib/helperTypes'

const LEVEL_LABELS: Record<CourseLevel, string> = {
  regular: 'Regular',
  honors: 'Honors',
  ap: 'AP',
  'ib-hl': 'IB HL',
  'ib-sl': 'IB SL',
  'dual-enrollment': 'Dual enrollment',
  'a-level': 'A-level',
}
const LEVEL_OPTIONS: Option<CourseLevel>[] = COURSE_LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] }))
const GRADE_OPTIONS: Option[] = ['9', '10', '11', '12'].map((g) => ({ value: g, label: `${g}th` }))
const AP_SCORE_OPTIONS: Option[] = ['1', '2', '3', '4', '5'].map((s) => ({ value: s, label: s }))

interface Form {
  name: string
  gradeYear: string | undefined
  level: CourseLevel | undefined
  planned: boolean
  apScore: string | undefined
}
const EMPTY: Form = { name: '', gradeYear: undefined, level: undefined, planned: false, apScore: undefined }

// Courses by year with their level, and AP scores. One at a time, like a transcript.
export default function HelperCourses({ onClose, onOpenSettings }: { onClose: () => void; onOpenSettings: () => void }) {
  const [courses, setCourses] = useState<Course[]>([])
  const [form, setForm] = useState<Form>(EMPTY)
  const [editing, setEditing] = useState<string | undefined>(undefined)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => watchCourses(setCourses), [])

  async function save() {
    const result = await saveCourse(
      { name: form.name, gradeYear: form.gradeYear, level: form.level, planned: form.planned, apScore: form.planned || form.level !== 'ap' ? undefined : form.apScore },
      editing,
    )
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setForm(EMPTY)
    setEditing(undefined)
  }

  function startEdit(c: Course) {
    setEditing(c.id)
    setForm({ name: c.name, gradeYear: String(c.gradeYear), level: c.level, planned: c.planned, apScore: c.apScore === undefined ? undefined : String(c.apScore) })
    setErrors({})
  }

  return (
    <section className="flex flex-col gap-4" data-testid="helper-courses" aria-labelledby="helper-courses-title">
      <div>
        <h2 id="helper-courses-title" className="text-xl font-semibold">Courses and AP scores</h2>
        <p className="mt-1 text-sm text-ink/70">Add them one at a time, like a transcript. Include courses you plan to take.</p>
      </div>

      <HelperTranscript onOpenSettings={onOpenSettings} />

      <div className="flex flex-col gap-3 rounded-2xl bg-ink/[0.03] p-3 ring-1 ring-ink/10">
        <TextInput id="course-name" label="Course name" placeholder="AP Biology" value={form.name} onChange={(v) => setForm({ ...form, name: v })} error={errors.name} />
        <ChoiceGroup id="course-grade" label="Which grade" options={GRADE_OPTIONS} value={form.gradeYear} onChange={(v) => setForm({ ...form, gradeYear: v })} error={errors.gradeYear} />
        <ChoiceGroup id="course-level" label="Level" options={LEVEL_OPTIONS} value={form.level} onChange={(v) => setForm({ ...form, level: v, apScore: v === 'ap' ? form.apScore : undefined })} error={errors.level} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={form.planned} data-testid="helper-course-planned" onChange={(e) => setForm({ ...form, planned: e.target.checked })} className="h-6 w-6" />
          I haven't taken it yet
        </label>
        {form.level === 'ap' && !form.planned && (
          <ChoiceGroup id="course-apScore" label="AP exam score (if you have it)" options={AP_SCORE_OPTIONS} value={form.apScore} onChange={(v) => setForm({ ...form, apScore: v })} error={errors.apScore} />
        )}
        <div className="flex gap-2">
          {editing && <QuietButton onClick={() => { setEditing(undefined); setForm(EMPTY); setErrors({}) }} testId="helper-course-cancel">Cancel</QuietButton>}
          <PrimaryButton onClick={() => void save()} testId="helper-course-save">{editing ? 'Save changes' : 'Add course'}</PrimaryButton>
        </div>
      </div>

      <ul className="flex flex-col gap-2" data-testid="helper-course-list">
        {courses.length === 0 && <li className="text-sm text-ink/60">No courses yet.</li>}
        {courses.map((c) => (
          <li key={c.id} className="flex items-center gap-2 rounded-2xl bg-surface p-2 pl-4 ring-1 ring-ink/15" data-testid="helper-course">
            <button type="button" onClick={() => startEdit(c)} className="min-h-11 flex-1 text-left">
              <span className="font-medium">{c.name}</span>
              <span className="block text-xs text-ink/60">
                {c.gradeYear}th grade · {LEVEL_LABELS[c.level]}
                {c.planned ? ' · planned' : ''}
                {c.apScore !== undefined ? ` · AP score ${c.apScore}` : ''}
              </span>
            </button>
            <button type="button" aria-label={`Remove ${c.name}`} onClick={() => void removeCourse(c.id)} className="flex h-11 w-11 items-center justify-center rounded-full text-ink/60 active:bg-ink/10">
              ✕
            </button>
          </li>
        ))}
      </ul>

      <QuietButton onClick={onClose} testId="helper-courses-done">Done</QuietButton>
    </section>
  )
}
