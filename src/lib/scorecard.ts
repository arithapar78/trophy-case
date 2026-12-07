// Phase 20: turns the College Scorecard bulk file (a big CSV) into our small
// list of US colleges. Pure functions only, so the rules can be tested without
// downloading anything. The script in scripts/build-us-colleges.ts is a thin
// wrapper that reads the file and writes the JSON.
//
// The rule that matters most: a gap stays a gap. The file marks a missing
// value as "", "NULL", "PS" (hidden for privacy) or "NA". Every one of those
// becomes "no value" here, never zero and never a guess.

export type Control = 'public' | 'private-nonprofit' | 'private-for-profit'

export interface UsCollege {
  id: string // "us-" plus the federal UNITID
  name: string
  city: string
  state: string
  url?: string
  netPriceCalculatorUrl?: string
  control: Control
  size?: number // undergraduates
  admissionRate?: number // 0 to 1
  satReadingWriting?: { p25: number; p75: number }
  satMath?: { p25: number; p75: number }
  actComposite?: { p25: number; p75: number }
  tuitionInState?: number
  tuitionOutOfState?: number
  netPrice?: number // average yearly net price, public or private column by control
  graduationRate?: number // 0 to 1
  retentionRate?: number // 0 to 1
  locale?: number // federal locale code, 11 (large city) to 43 (remote rural)
}

export interface UsCounts {
  total: number
  withAdmissionRate: number
  withSatOrAct: number
  withAdmissionRateAndTests: number
  withAdmissionRateNoTests: number
  withNoAdmissionRate: number
}

const EMPTY_MARKERS = new Set(['', 'NULL', 'PS', 'NA'])

export function cleanText(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return EMPTY_MARKERS.has(trimmed) ? undefined : trimmed
}

export function cleanNumber(value: string | undefined): number | undefined {
  const text = cleanText(value)
  if (text === undefined) return undefined
  const n = Number(text)
  return Number.isFinite(n) ? n : undefined
}

// A small CSV reader (RFC 4180: quoted fields, doubled quotes, commas and line
// breaks inside quotes). Yields one row at a time so the whole file never has
// to sit in memory as rows.
export function* parseCsv(text: string): Generator<string[]> {
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0
  const n = text.length
  while (i < n) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += ch
      i++
      continue
    }
    if (ch === '"') {
      inQuotes = true
      i++
    } else if (ch === ',') {
      row.push(field)
      field = ''
      i++
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      i++
      row.push(field)
      field = ''
      if (row.length > 1 || row[0] !== '') yield row
      row = []
    } else {
      field += ch
      i++
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    if (row.length > 1 || row[0] !== '') yield row
  }
}

function range(p25: string | undefined, p75: string | undefined): { p25: number; p75: number } | undefined {
  const low = cleanNumber(p25)
  const high = cleanNumber(p75)
  // Both ends or nothing: half a range cannot place a student.
  if (low === undefined || high === undefined || high < low) return undefined
  return { p25: low, p75: high }
}

function controlFrom(code: string | undefined): Control | undefined {
  if (code === '1') return 'public'
  if (code === '2') return 'private-nonprofit'
  if (code === '3') return 'private-for-profit'
  return undefined
}

// Copies a key only when it has a value, so a gap is an absent key.
function put<K extends keyof UsCollege>(target: UsCollege, key: K, value: UsCollege[K] | undefined) {
  if (value !== undefined) target[key] = value
}

export function collegeFromRow(get: (column: string) => string | undefined): UsCollege | undefined {
  // Operating schools whose main award is the bachelor's degree.
  if (get('PREDDEG') !== '3' || get('CURROPER') !== '1') return undefined
  const unitId = cleanText(get('UNITID'))
  const name = cleanText(get('INSTNM'))
  const state = cleanText(get('STABBR'))
  const control = controlFrom(cleanText(get('CONTROL')))
  if (!unitId || !name || !state || !control) return undefined

  const college: UsCollege = {
    id: `us-${unitId}`,
    name,
    city: cleanText(get('CITY')) ?? '',
    state,
    control,
  }
  const url = cleanText(get('INSTURL'))
  const calc = cleanText(get('NPCURL'))
  put(college, 'url', url && /^https?:\/\//i.test(url) ? url : url ? `https://${url}` : undefined)
  put(college, 'netPriceCalculatorUrl', calc && /^https?:\/\//i.test(calc) ? calc : calc ? `https://${calc}` : undefined)
  put(college, 'size', cleanNumber(get('UGDS')))
  put(college, 'admissionRate', cleanNumber(get('ADM_RATE')))
  put(college, 'satReadingWriting', range(get('SATVR25'), get('SATVR75')))
  put(college, 'satMath', range(get('SATMT25'), get('SATMT75')))
  put(college, 'actComposite', range(get('ACTCM25'), get('ACTCM75')))
  put(college, 'tuitionInState', cleanNumber(get('TUITIONFEE_IN')))
  put(college, 'tuitionOutOfState', cleanNumber(get('TUITIONFEE_OUT')))
  put(college, 'netPrice', cleanNumber(get(control === 'public' ? 'NPT4_PUB' : 'NPT4_PRIV')))
  put(college, 'graduationRate', cleanNumber(get('C150_4')))
  put(college, 'retentionRate', cleanNumber(get('RET_FT4')))
  put(college, 'locale', cleanNumber(get('LOCALE')))
  return college
}

export function countColleges(colleges: UsCollege[]): UsCounts {
  const hasTests = (c: UsCollege) => Boolean((c.satReadingWriting && c.satMath) || c.actComposite)
  const hasRate = (c: UsCollege) => c.admissionRate !== undefined
  return {
    total: colleges.length,
    withAdmissionRate: colleges.filter(hasRate).length,
    withSatOrAct: colleges.filter(hasTests).length,
    withAdmissionRateAndTests: colleges.filter((c) => hasRate(c) && hasTests(c)).length,
    withAdmissionRateNoTests: colleges.filter((c) => hasRate(c) && !hasTests(c)).length,
    withNoAdmissionRate: colleges.filter((c) => !hasRate(c)).length,
  }
}

// The whole job: CSV text in, colleges and counts out. Sorted by name so a
// refresh produces a tidy, comparable diff.
export function buildUsColleges(csvText: string): { colleges: UsCollege[]; counts: UsCounts } {
  const rows = parseCsv(csvText)
  const first = rows.next()
  // A finished generator hands back no row, which means the file had no lines.
  if (first.done || !Array.isArray(first.value)) throw new Error('The file is empty.')
  const header: string[] = first.value
  const index = new Map<string, number>()
  header.forEach((name, i) => index.set(name.replace(/^﻿/, ''), i))
  for (const required of ['UNITID', 'INSTNM', 'STABBR', 'CONTROL', 'PREDDEG', 'CURROPER', 'ADM_RATE']) {
    if (!index.has(required)) throw new Error(`This does not look like the Scorecard institution file: no ${required} column.`)
  }

  const colleges: UsCollege[] = []
  for (const row of rows) {
    const college = collegeFromRow((column) => {
      const at = index.get(column)
      return at === undefined ? undefined : row[at]
    })
    if (college) colleges.push(college)
  }
  colleges.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  return { colleges, counts: countColleges(colleges) }
}
