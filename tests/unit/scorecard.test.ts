// Phase 20, Feature 38: reading the Scorecard file. A gap must stay a gap.

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildUsColleges, cleanNumber, cleanText, parseCsv } from '../../src/lib/scorecard'

const HEADER =
  'UNITID,INSTNM,CITY,STABBR,INSTURL,NPCURL,PREDDEG,CONTROL,LOCALE,ADM_RATE,SATVR25,SATVR75,SATMT25,SATMT75,ACTCM25,ACTCM75,UGDS,TUITIONFEE_IN,TUITIONFEE_OUT,NPT4_PUB,NPT4_PRIV,C150_4,RET_FT4,CURROPER'

function csv(...lines: string[]): string {
  return [HEADER, ...lines].join('\n')
}

describe('T20.5 the CSV reader', () => {
  it('reads quoted commas, doubled quotes and line breaks inside quotes', () => {
    const rows = [...parseCsv('a,b,c\n"x, y","say ""hi""","line1\nline2"\n')]
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'say "hi"', 'line1\nline2'],
    ])
  })

  it('handles Windows line endings and a file that does not end in a newline', () => {
    expect([...parseCsv('a,b\r\n1,2')]).toEqual([['a', 'b'], ['1', '2']])
  })

  it('keeps empty fields in place', () => {
    expect([...parseCsv('a,b,c\n1,,3')][1]).toEqual(['1', '', '3'])
  })
})

describe('T20.5 gaps stay gaps', () => {
  it('turns blank, NULL, PS and NA into no value, never zero', () => {
    for (const v of ['', 'NULL', 'PS', 'NA', '  ', undefined]) {
      expect(cleanNumber(v)).toBeUndefined()
      expect(cleanText(v)).toBeUndefined()
    }
    expect(cleanNumber('0')).toBe(0) // a real zero is a real zero
    expect(cleanNumber('abc')).toBeUndefined()
    expect(cleanNumber('0.0365')).toBe(0.0365)
  })

  it('leaves out a field the file hides, and keeps the rest', () => {
    const { colleges } = buildUsColleges(
      csv('100,Test University,Town,TX,test.edu,,3,2,21,PS,NULL,NULL,NA,NA,,,1200,,,NULL,25000,0.5,0.8,1'),
    )
    expect(colleges).toHaveLength(1)
    const c = colleges[0]
    expect(c.admissionRate).toBeUndefined()
    expect('admissionRate' in c).toBe(false)
    expect(c.satMath).toBeUndefined()
    expect(c.actComposite).toBeUndefined()
    expect(c.tuitionInState).toBeUndefined()
    expect(c.netPrice).toBe(25000) // private school: the private column
    expect(c.size).toBe(1200)
    expect(c.url).toBe('https://test.edu')
    expect(c.id).toBe('us-100')
  })

  it('needs both ends of a score range, or leaves it out', () => {
    const { colleges } = buildUsColleges(csv('1,A,X,CA,a.edu,,3,1,12,0.5,600,NULL,650,720,,,5000,,,,,,,1'))
    expect(colleges[0].satReadingWriting).toBeUndefined()
    expect(colleges[0].satMath).toEqual({ p25: 650, p75: 720 })
  })

  it('uses the public net price column for a public school', () => {
    const { colleges } = buildUsColleges(csv('2,B,X,CA,b.edu,,3,1,12,0.5,,,,,,,5000,9000,30000,11000,22000,,,1'))
    expect(colleges[0].netPrice).toBe(11000)
  })
})

describe('T20.5 which schools count', () => {
  it('keeps only operating schools whose main award is the bachelor\'s degree', () => {
    const { colleges, counts } = buildUsColleges(
      csv(
        '1,Keep,X,CA,k.edu,,3,1,12,0.5,,,,,,,100,,,,,,,1',
        '2,Community College,X,CA,c.edu,,2,1,12,0.9,,,,,,,100,,,,,,,1',
        '3,Closed College,X,CA,d.edu,,3,1,12,0.5,,,,,,,100,,,,,,,0',
        '4,No Control,X,CA,e.edu,,3,NULL,12,0.5,,,,,,,100,,,,,,,1',
      ),
    )
    expect(colleges.map((c) => c.name)).toEqual(['Keep'])
    expect(counts.total).toBe(1)
  })

  it('counts schools with and without a rate and test scores', () => {
    const { counts } = buildUsColleges(
      csv(
        '1,A,X,CA,a.edu,,3,1,12,0.5,600,700,600,700,,,1,,,,,,,1',
        '2,B,X,CA,b.edu,,3,1,12,0.5,,,,,25,30,1,,,,,,,1',
        '3,C,X,CA,c.edu,,3,1,12,0.5,,,,,,,1,,,,,,,1',
        '4,D,X,CA,d.edu,,3,1,12,NULL,,,,,,,1,,,,,,,1',
      ),
    )
    expect(counts).toEqual({
      total: 4,
      withAdmissionRate: 3,
      withSatOrAct: 2,
      withAdmissionRateAndTests: 2,
      withAdmissionRateNoTests: 1,
      withNoAdmissionRate: 1,
    })
  })

  it('refuses a file that is not the institution file', () => {
    expect(() => buildUsColleges('a,b\n1,2')).toThrow(/Scorecard institution file/)
  })
})

describe('T20.6 the real us.json', () => {
  const file = JSON.parse(readFileSync(new URL('../../src/data/colleges/us.json', import.meta.url), 'utf8'))

  it('has a source record with a URL and a release date', () => {
    expect(file.source.url).toMatch(/^https:\/\//)
    expect(file.source.released).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(file.source.file).toBeTruthy()
  })

  it('has a believable number of schools, each with an id, name, state and control', () => {
    expect(file.colleges.length).toBeGreaterThan(1500)
    const ids = new Set<string>()
    for (const c of file.colleges) {
      expect(c.id).toMatch(/^us-\d+$/)
      expect(ids.has(c.id)).toBe(false)
      ids.add(c.id)
      expect(c.name).toBeTruthy()
      expect(c.state).toMatch(/^[A-Z]{2}$/)
      expect(['public', 'private-nonprofit', 'private-for-profit']).toContain(c.control)
    }
  })

  it('never holds the file\'s own "missing" markers, and never an invented zero', () => {
    const text = JSON.stringify(file.colleges)
    for (const marker of ['"NA"', '"PS"', '"NULL"']) expect(text).not.toContain(marker)
    for (const c of file.colleges) {
      // No school really admits 0% or has a 0 point SAT range.
      if ('admissionRate' in c) expect(c.admissionRate).toBeGreaterThan(0)
      for (const r of [c.satReadingWriting, c.satMath, c.actComposite]) {
        if (r) {
          expect(r.p25).toBeGreaterThan(0)
          expect(r.p75).toBeGreaterThanOrEqual(r.p25)
        }
      }
      if ('size' in c) expect(c.size).toBeGreaterThanOrEqual(0)
    }
  })

  it('keeps score ranges inside the real scales', () => {
    for (const c of file.colleges) {
      for (const r of [c.satReadingWriting, c.satMath]) if (r) expect(r.p75).toBeLessThanOrEqual(800)
      if (c.actComposite) expect(c.actComposite.p75).toBeLessThanOrEqual(36)
      if (c.admissionRate !== undefined) expect(c.admissionRate).toBeLessThanOrEqual(1)
    }
  })
})
