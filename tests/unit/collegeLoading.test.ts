// Phase 20, T20.8: the college files are big, so only the Helper may load
// them, and only with import(). A static import would put them in the main app.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'data' ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

describe('T20.8 college data is only loaded on demand', () => {
  it('no file in src/ imports the JSON files statically', () => {
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8')
      const staticImport = /^\s*import\s[^\n]*['"][^'"]*data\/colleges\/[^'"]*['"]/m
      expect(staticImport.test(text), `${file} imports college data statically`).toBe(false)
    }
  })

  it('src/lib/colleges.ts loads each file with import()', () => {
    const text = readFileSync('src/lib/colleges.ts', 'utf8')
    for (const name of ['us', 'us-gpa', 'uk', 'world-links']) {
      expect(text).toContain(`import('../data/colleges/${name}.json')`)
    }
  })

  it('only the Helper files use loadColleges', () => {
    const users = sourceFiles('src').filter(
      (f) => !f.endsWith('colleges.ts') && readFileSync(f, 'utf8').includes('loadColleges'),
    )
    for (const f of users) expect(f.toLowerCase()).toContain('helper')
  })
})
