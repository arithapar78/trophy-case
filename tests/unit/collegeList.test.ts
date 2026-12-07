import { describe, expect, it } from 'vitest'
import { fitsPreferences, isOlderThan, searchColleges, sizeBand, suggestList, wantedCountries } from '../../src/lib/collegeList'
import type { CollegeData, UsCollege } from '../../src/lib/colleges'
import type { StudentNumbers } from '../../src/lib/chances'

const mk = (id: string, over: Partial<UsCollege>): UsCollege =>
  ({ id, name: id, city: 'Town', state: 'CA', control: 'public', size: 5000, admissionRate: 0.5, satMath: { p25: 500, p75: 600 }, satReadingWriting: { p25: 500, p75: 600 }, ...over }) as UsCollege

const student: StudentNumbers = { satMath: 700, satReadingWriting: 700, coursesEntered: 0, advancedCourses: 0, achievements: 0, strongActivities: 0 }

describe('college list', () => {
  const us = [mk('us-reach', { admissionRate: 0.1 }), mk('us-target', { admissionRate: 0.3, satMath: { p25: 650, p75: 750 }, satReadingWriting: { p25: 650, p75: 750 } }), mk('us-safe', { admissionRate: 0.9 }), mk('us-norate', { admissionRate: undefined })]
  const data = { us, usGpa: [], uk: [], worldLinks: [] } as unknown as CollegeData

  it('sorts into the three tiers and leaves out schools with no admission rate', () => {
    const list = suggestList(data, student, {})
    expect(list.reach.map((r) => r.college.id)).toEqual(['us-reach'])
    expect(list.safety.map((r) => r.college.id)).toEqual(['us-safe'])
    const all = [...list.reach, ...list.target, ...list.safety].map((r) => r.college.id)
    expect(all).not.toContain('us-norate')
  })
  it('gives no list when the student has no score or GPA', () => {
    const list = suggestList(data, { coursesEntered: 0, advancedCourses: 0, achievements: 0, strongActivities: 0 }, {})
    expect([...list.reach, ...list.target, ...list.safety]).toHaveLength(0)
  })
  it('respects size, setting and budget but keeps schools with no value', () => {
    expect(fitsPreferences(mk('a', { size: 500 }), { sizePreference: 'large' })).toBe(false)
    expect(fitsPreferences(mk('a', { size: undefined }), { sizePreference: 'large' })).toBe(true)
    expect(fitsPreferences(mk('a', { netPrice: 40000 }), { yearlyBudgetUsd: 30000 })).toBe(false)
    expect(fitsPreferences(mk('a', { netPrice: undefined }), { yearlyBudgetUsd: 30000 })).toBe(true)
    expect(fitsPreferences(mk('a', { locale: 12 }), { settingPreference: 'rural' })).toBe(false)
  })
  it('bands sizes', () => {
    expect([sizeBand(500), sizeBand(5000), sizeBand(20000), sizeBand(undefined)]).toEqual(['small', 'medium', 'large', undefined])
  })
  it('searches by name, city or state and caps the result', () => {
    const many = Array.from({ length: 100 }, (_, i) => mk(`school-${i}`, {}))
    expect(searchColleges(many, { query: '', state: '', size: '', control: '' })).toHaveLength(30)
    expect(searchColleges(us, { query: 'REACH', state: '', size: '', control: '' }).map((c) => c.id)).toEqual(['us-reach'])
    expect(searchColleges(us, { query: '', state: 'NY', size: '', control: '' })).toHaveLength(0)
  })
  it('defaults to the US and flags old dates', () => {
    expect(wantedCountries({})).toEqual(['United States'])
    expect(wantedCountries({ preferredCountries: ['Canada'] })).toEqual(['Canada'])
    expect(isOlderThan('2024-01-01', new Date('2026-12-07'), 18)).toBe(true)
    expect(isOlderThan('2026-10-01', new Date('2026-12-07'), 18)).toBe(false)
  })
})
