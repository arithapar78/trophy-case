// The checks every AI-polished line must pass before it is allowed anywhere
// near a résumé. The AI may fix spelling and grammar and reword; it may not
// add facts. We cannot read its mind, so we check what is detectable:
// numbers and years that are not in the entry, capitalised names that are
// not in the entry, first and second person, weaknesses, and length.
// No imports: the server uses this file too (see gotcha 1).

export const MAX_TITLE_LENGTH = 70
export const MAX_NOTE_LENGTH = 140
export const MAX_SUMMARY_LENGTH = 320
export const MAX_MERGE_GROUP = 4

export type CheckResult = { ok: true } | { ok: false; reason: string }

const fail = (reason: string): CheckResult => ({ ok: false, reason })

// Edit distance, for "Thaper" versus "Thapar" and "TYE" versus "TiE".
export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1))
      last = keep
    }
  }
  return prev[b.length]
}

const wordsOf = (text: string) => text.match(/[\p{L}\p{N}'’-]+/gu) ?? []
const numbersOf = (text: string) => (text.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, '').replace(/,/g, ''))

// Words that are fine to capitalise anywhere (titles often do).
const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'of', 'in', 'at', 'on', 'for', 'to', 'with', 'by', 'from', 'as', 'or'])

// Is this word in the source, or one or two letters away from a word in it?
function knownWord(word: string, sourceWords: Set<string>): boolean {
  const lower = word.toLowerCase()
  if (sourceWords.has(lower) || SMALL_WORDS.has(lower)) return true
  const allowed = lower.length <= 3 ? 1 : 2
  for (const known of sourceWords) {
    if (Math.abs(known.length - lower.length) <= allowed && editDistance(known, lower) <= allowed) return true
  }
  return false
}

const FIRST_PERSON = /\b(I|I'm|I’m|I've|I’ve|I'd|I’d|I'll|I’ll|me|my|mine|myself|we|our|ours|us)\b/
const SECOND_PERSON = /\b(you|your|yours|yourself)\b/i
const WEAKNESS = /\b(weak|weakness|weaknesses|struggle[sd]?|struggling|lacks?|lacking|needs? to|should|could improve|room for improvement|however|but)\b/i

// A note starts with an action verb ("Led", "Organized"). Past tense ends in
// "ed", a few common ones are irregular. A capitalised first word that is
// neither is treated as a name and checked like any other.
const IRREGULAR_VERBS = new Set([
  'led', 'won', 'built', 'ran', 'made', 'taught', 'wrote', 'gave', 'took', 'spoke', 'chose', 'began', 'grew', 'drew', 'held', 'kept',
  'sold', 'set', 'put', 'cut', 'met', 'sang', 'swam', 'dove', 'rode', 'found', 'brought', 'sent', 'spent', 'stood', 'taught', 'thought',
  'became', 'came', 'went', 'got', 'did', 'had', 'learned', 'earned', 'read', 'lit', 'wove', 'shot', 'threw', 'caught', 'fought',
])
function looksLikeVerb(word: string): boolean {
  const lower = word.toLowerCase()
  return IRREGULAR_VERBS.has(lower) || (lower.length > 3 && (lower.endsWith('ed') || lower.endsWith('ing')))
}

// Finds anything in `text` that is not in `source`. `skipFirstWord` is for
// a sentence that starts with an action verb ("Led", "Organized").
export function inventedFact(text: string, source: string, firstWord: 'check' | 'verb' | 'any', studentName: string[] = []): string | undefined {
  const sourceNumbers = new Set(numbersOf(source))
  for (const n of numbersOf(text)) if (!sourceNumbers.has(n)) return `the number ${n}`

  const sourceWords = new Set(wordsOf(source).map((w) => w.toLowerCase()))
  const sentences = text.split(/(?<=[.!?])\s+/)
  for (const sentence of sentences) {
    const words = wordsOf(sentence)
    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      // The student's own name never belongs in a line (it is in the heading),
      // even where a sentence starts, unless the entry's own words had it.
      const lower = word.toLowerCase()
      if (!sourceWords.has(lower) && studentName.some((n) => editDistance(n, lower) <= 1)) return `the name "${word}"`
      if (i === 0 && firstWord === 'any') continue
      if (i === 0 && firstWord === 'verb' && looksLikeVerb(word)) continue
      if (!/^\p{Lu}/u.test(word)) continue
      if (!knownWord(word, sourceWords)) return `the name "${word}"`
    }
  }
  return undefined
}

// A quoted name that is in the entry word for word ('How to make your own
// barometer?') may contain "your" or "my"; that is the project's name, not
// the line talking to the reader.
function withoutQuotedSourceNames(text: string, source: string): string {
  const lowerSource = source.toLowerCase()
  return text.replace(/['"‘“]([^'"’”]{3,}?)['"’”]/g, (whole, inner: string) => (lowerSource.includes(inner.toLowerCase()) ? '' : whole))
}

function commonProblems(text: string, max: number, source = ''): CheckResult {
  if (text.length > max) return fail('too long')
  if (/\.\.\.|…/.test(text)) return fail('cut off with dots')
  const spoken = withoutQuotedSourceNames(text, source)
  if (FIRST_PERSON.test(spoken)) return fail('first person')
  if (SECOND_PERSON.test(spoken)) return fail('second person')
  return { ok: true }
}

// A polished title: a cleaned-up name of the achievement.
export function checkPolishedTitle(title: string, source: string, studentName: string[] = []): CheckResult {
  if (!title.trim()) return fail('empty')
  const common = commonProblems(title, MAX_TITLE_LENGTH, source)
  if (!common.ok) return common
  const invented = inventedFact(title, source, 'check', studentName)
  return invented ? fail(`added ${invented}`) : { ok: true }
}

// A polished line under the title. May be empty (nothing worth saying).
export function checkPolishedNote(note: string, source: string, studentName: string[] = []): CheckResult {
  if (!note.trim()) return { ok: true }
  const common = commonProblems(note, MAX_NOTE_LENGTH, source)
  if (!common.ok) return common
  const invented = inventedFact(note, source, 'verb', studentName)
  return invented ? fail(`added ${invented}`) : { ok: true }
}

// The résumé's own summary: 2 to 3 lines, no "I" or "you", no weaknesses.
export function checkPolishedSummary(summary: string, source: string, studentName: string[] = []): CheckResult {
  if (!summary.trim()) return { ok: true }
  const common = commonProblems(summary, MAX_SUMMARY_LENGTH)
  if (!common.ok) return common
  if (WEAKNESS.test(summary)) return fail('talks about weaknesses')
  const invented = inventedFact(summary, source, 'any', studentName)
  return invented ? fail(`added ${invented}`) : { ok: true }
}

// Keeps the first whole sentences that fit in `max` characters. Nothing is
// cut mid-sentence and nothing is added, so a summary that ran long still
// says only true things. Returns '' when not even one sentence fits.
export function trimToWholeSentences(text: string, max: number): string {
  if (text.length <= max) return text
  let kept = ''
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    const next = kept ? `${kept} ${sentence}` : sentence
    if (next.length > max) break
    kept = next
  }
  return kept
}

// The lowercase words of a name, for the checks above. Very short ones are skipped.
export function nameWords(name: string): string[] {
  return (name.match(/[\p{L}'’-]+/gu) ?? []).map((w) => w.toLowerCase()).filter((w) => w.length >= 3)
}

function normalised(title: string): string {
  return title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '')
}

// Two achievements may be merged only if their titles are close: the same
// thing written twice, not two different things the AI thought alike.
export function similarTitles(a: string, b: string): boolean {
  const x = normalised(a)
  const y = normalised(b)
  if (!x || !y) return false
  if (x === y || x.includes(y) || y.includes(x)) return true
  return editDistance(x, y) <= Math.max(2, Math.floor(Math.max(x.length, y.length) * 0.3))
}
