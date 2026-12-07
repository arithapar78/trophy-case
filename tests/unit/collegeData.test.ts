// Phase 20, T20.7: the hand-entered college files. Every number needs a source.

import { describe, expect, it } from 'vitest'
import gpaFile from '../../src/data/colleges/us-gpa.json'
import ukFile from '../../src/data/colleges/uk.json'
import worldFile from '../../src/data/colleges/world-links.json'
import usFile from '../../src/data/colleges/us.json'
import type { UkRecord, UsGpaRecord, WorldLink } from '../../src/lib/colleges'

const gpa = gpaFile.records as UsGpaRecord[]
const uk = ukFile.records as UkRecord[]
const world = worldFile.records as WorldLink[]
const usIds = new Set((usFile.colleges as { id: string }[]).map((c) => c.id))

describe('us-gpa.json', () => {
  it('has 18 schools and each one is a real school in us.json', () => {
    expect(gpa).toHaveLength(18)
    for (const r of gpa) expect(usIds.has(r.id)).toBe(true)
  })

  it('gives every number a document link, a year, a page, the exact line and a day checked', () => {
    for (const r of gpa) {
      expect(r.source.url).toMatch(/^https:\/\/|^http:\/\//)
      expect(r.source.documentYear).toMatch(/^20\d\d-\d\d$/)
      expect(r.source.item).toBe('C12')
      expect(r.source.page).toBeTruthy()
      expect(r.source.lineRead.length).toBeGreaterThan(3)
      expect(r.source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('marks a GPA weighted only when it is above 4.0, and "not-stated" otherwise', () => {
    for (const r of gpa) {
      expect(r.averageGpa).toBeDefined()
      if ((r.averageGpa ?? 0) > 4) expect(r.weighting).toBe('weighted')
      else expect(r.weighting).toBe('not-stated')
    }
  })

  it('never claims unweighted: the document does not say', () => {
    expect(gpa.every((r) => r.weighting !== ('unweighted' as string))).toBe(true)
  })

  it('keeps the UC Davis year (2023-24) so the app can show it', () => {
    const davis = gpa.find((r) => r.id === 'us-110644')
    expect(davis?.source.documentYear).toBe('2023-24')
  })

  it('has no Northeastern record: its 4.22 could not be confirmed', () => {
    expect(gpa.some((r) => r.id === 'us-167358')).toBe(false)
  })
})

describe('uk.json', () => {
  it('has a source link and a checked day on every record', () => {
    for (const r of uk) {
      expect(r.source.url).toMatch(/^https:\/\//)
      expect(r.source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('has either grades or an explicit "varies by course", never both missing', () => {
    for (const r of uk) expect(Boolean(r.aLevelLow) || r.variesByCourse).toBe(true)
  })

  it('ships Royal Holloway as policy only: a link and no grades or invented course page', () => {
    const rh = uk.find((r) => r.id === 'uk-royal-holloway-university-of-london')
    expect(rh?.policyOnly).toBe(true)
    expect(rh?.aLevelLow).toBeUndefined()
    expect(rh?.aLevelHigh).toBeUndefined()
    expect(rh?.source.url).toBe('https://www.royalholloway.ac.uk/studying-here/applying/undergraduate/how-to-apply/')
  })
})

describe('world-links.json', () => {
  it('has only a name, a country and an https link: no numbers', () => {
    for (const r of world) {
      expect(r.admissionsUrl.startsWith('https://')).toBe(true)
      expect(Object.keys(r).sort()).toEqual(['admissionsUrl', 'checkedOn', 'country', 'id', 'name'])
    }
  })
})
