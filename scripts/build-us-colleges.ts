// Rebuilds src/data/colleges/us.json from the College Scorecard bulk file.
// Run it once a year when the Department of Education publishes new data:
//
//   1. Download "Most recent institution-level data" from
//      https://collegescorecard.ed.gov/data/ (a .zip) and unzip it.
//   2. node scripts/build-us-colleges.ts path/to/Most-Recent-Cohorts-Institution.csv --released=2026-11-02
//
// No library is needed: Node 22.6 or newer can run TypeScript directly, and the
// reading rules live in src/lib/scorecard.ts, which has its own tests.

import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { buildUsColleges } from '../src/lib/scorecard.ts'

const args = process.argv.slice(2)
const csvPath = args.find((a) => !a.startsWith('--'))
const released = args.find((a) => a.startsWith('--released='))?.slice('--released='.length)

if (!csvPath || !released || !/^\d{4}-\d{2}-\d{2}$/.test(released)) {
  console.error('Usage: node scripts/build-us-colleges.ts <Most-Recent-Cohorts-Institution.csv> --released=YYYY-MM-DD')
  console.error('The release date is on https://collegescorecard.ed.gov/data/ ("last updated").')
  process.exit(1)
}

const { colleges, counts } = buildUsColleges(readFileSync(csvPath, 'utf8'))

// One source record for the whole file. Every number in `colleges` comes from it.
const output = {
  source: {
    name: 'U.S. Department of Education, College Scorecard (institution-level data, most recent cohorts)',
    url: 'https://collegescorecard.ed.gov/data/',
    file: basename(csvPath),
    released: released,
    builtOn: new Date().toISOString().slice(0, 10),
    note: 'A value the file marks as missing or hidden (blank, NULL, PS, NA) is left out, never filled in.',
  },
  colleges,
}

const outPath = new URL('../src/data/colleges/us.json', import.meta.url)
writeFileSync(outPath, JSON.stringify(output))
console.log(JSON.stringify(counts, null, 2))
console.log(`Wrote ${colleges.length} schools to src/data/colleges/us.json`)
