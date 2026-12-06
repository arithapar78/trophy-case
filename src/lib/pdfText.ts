// Text for the résumé PDF, using the PDF's built-in Helvetica (no font
// file, no library). Three jobs:
//
//  1. sanitizeForPdf: keep only characters Helvetica can show (the
//     "WinAnsi" set: English plus accented letters, curly quotes, dashes).
//     Emoji are dropped; other unknown characters become "?". A broken
//     file is never the result.
//  2. encodeWinAnsi: turn that clean text into the single bytes a PDF wants.
//  3. measure / wrapText: how wide text is, so lines can be wrapped exactly.

export type FontName = 'regular' | 'bold'

// Characters in WinAnsi (Windows-1252) that are not the same as their
// Unicode number. 0xA0-0xFF and ASCII are the same in both.
const WIN_ANSI_SPECIALS: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e,
  0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
}
const BYTE_TO_CHAR = new Map<number, string>()
for (const [unicode, byte] of Object.entries(WIN_ANSI_SPECIALS)) BYTE_TO_CHAR.set(byte, String.fromCodePoint(Number(unicode)))

function winAnsiByte(codePoint: number): number | undefined {
  if (codePoint >= 0x20 && codePoint <= 0x7e) return codePoint
  if (codePoint >= 0xa1 && codePoint <= 0xff) return codePoint // 0xA0 is a no-break space, handled as a space below
  return WIN_ANSI_SPECIALS[codePoint]
}

// Pieces of emoji that are not "pictographs" themselves: joiners, skin
// tones, flags, keycaps, variation selectors.
const EMOJI_GLUE = /[‍⃣︎️\u{1f3fb}-\u{1f3ff}\u{1f1e6}-\u{1f1ff}\u{e0020}-\u{e007f}]/u
const PICTOGRAPH = /\p{Extended_Pictographic}/u

export function sanitizeForPdf(text: string): string {
  let out = ''
  for (const ch of text.normalize('NFC')) {
    const cp = ch.codePointAt(0)!
    if (cp === 0xa0 || /\s/u.test(ch)) {
      out += ' ' // tabs, new lines and odd spaces all become one space
    } else if (winAnsiByte(cp) !== undefined) {
      out += ch
    } else if (cp < 0x20 || cp === 0x7f || (cp >= 0x80 && cp < 0xa0)) {
      // stray control characters: dropped
    } else if (PICTOGRAPH.test(ch) || EMOJI_GLUE.test(ch)) {
      // emoji: dropped, so "Won gold 🏆" is just "Won gold"
    } else {
      // A letter with an accent Helvetica lacks (ā, ő): keep the plain letter.
      const base = ch.normalize('NFD')[0]
      out += base && base !== ch && base.charCodeAt(0) >= 0x41 && base.charCodeAt(0) <= 0x7a ? base : '?'
    }
  }
  return out.replace(/ {2,}/g, ' ').trim()
}

// Sanitized text to bytes. Anything that slipped through becomes "?".
export function encodeWinAnsi(text: string): Uint8Array {
  const bytes: number[] = []
  for (const ch of text) {
    bytes.push(winAnsiByte(ch.codePointAt(0)!) ?? 0x3f)
  }
  return Uint8Array.from(bytes)
}

export function toHexString(bytes: Uint8Array): string {
  return '<' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') + '>'
}

// ---- Widths: the standard Helvetica numbers, in 1/1000 of the font size ----

const ASCII_REGULAR =
  '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278' + // space ! " # $ % & ' ( ) * + , - . /
  ' 556 556 556 556 556 556 556 556 556 556' + // 0-9
  ' 278 278 584 584 584 556 1015' + // : ; < = > ? @
  ' 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611' + // A-Z
  ' 278 278 278 469 556 333' + // [ \ ] ^ _ `
  ' 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500' + // a-z
  ' 334 260 334 584' // { | } ~
const ASCII_BOLD =
  '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278' +
  ' 556 556 556 556 556 556 556 556 556 556' +
  ' 333 333 584 584 584 611 975' +
  ' 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611' +
  ' 333 278 333 584 556 333' +
  ' 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500' +
  ' 389 280 389 584'

function table(source: string): number[] {
  return source.split(' ').map(Number)
}
const WIDTHS: Record<FontName, number[]> = { regular: table(ASCII_REGULAR), bold: table(ASCII_BOLD) }

// Widths of the few non-ASCII characters that are not just an accented letter.
const SPECIAL_WIDTHS: Record<FontName, Record<string, number>> = {
  regular: { '•': 350, '–': 556, '—': 1000, '‘': 222, '’': 222, '“': 333, '”': 333, '…': 1000, '€': 556, '™': 1000, '©': 737, '®': 737, '°': 400, '·': 278 },
  bold: { '•': 350, '–': 556, '—': 1000, '‘': 278, '’': 278, '“': 500, '”': 500, '…': 1000, '€': 556, '™': 1000, '©': 737, '®': 737, '°': 400, '·': 278 },
}

function charWidth(ch: string, font: FontName): number {
  const cp = ch.codePointAt(0)!
  if (cp >= 0x20 && cp <= 0x7e) return WIDTHS[font][cp - 0x20]
  const special = SPECIAL_WIDTHS[font][ch]
  if (special !== undefined) return special
  // An accented letter is as wide as its plain letter.
  const base = ch.normalize('NFD')[0]
  const baseCp = base.codePointAt(0)!
  if (baseCp >= 0x20 && baseCp <= 0x7e) return WIDTHS[font][baseCp - 0x20]
  return 556 // anything else is close to the width of a digit
}

export function measure(text: string, font: FontName, size: number): number {
  let total = 0
  for (const ch of text) total += charWidth(ch, font)
  return (total * size) / 1000
}

// Splits text into lines no wider than `width` points. With `maxLines`, the
// last line ends in "..." if there was more.
export function wrapText(text: string, width: number, font: FontName, size: number, maxLines = Infinity, ellipsis = true): string[] {
  const fits = (s: string) => measure(s, font, size) <= width
  const lines: string[] = []
  let current = ''
  for (const word of text.split(' ').filter(Boolean)) {
    let piece = word
    // A single word wider than the line is broken by letter.
    while (!fits(piece)) {
      let cut = 1
      while (cut < piece.length && fits(piece.slice(0, cut + 1))) cut++
      if (current) {
        lines.push(current)
        current = ''
      }
      lines.push(piece.slice(0, cut))
      piece = piece.slice(cut)
    }
    if (!current) current = piece
    else if (fits(`${current} ${piece}`)) current = `${current} ${piece}`
    else {
      lines.push(current)
      current = piece
    }
  }
  if (current) lines.push(current)
  if (lines.length === 0) return []
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  if (!ellipsis) return kept // cut at a word, nothing added
  let last = kept[maxLines - 1]
  while (last.length > 0 && !fits(`${last}...`)) last = last.slice(0, -1).trimEnd()
  kept[maxLines - 1] = `${last}...`
  return kept
}

// ---- Cutting text down without a trailing "..." (Phase 19) ----

// Whole sentences of `text` that fit in `maxLines` lines. If not even the
// first sentence fits, nothing: a half sentence reads worse than none.
export function fitSentences(text: string, width: number, font: FontName, size: number, maxLines: number): string[] {
  if (maxLines <= 0 || !text) return []
  const whole = wrapText(text, width, font, size)
  if (whole.length <= maxLines) return whole
  const sentences = text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? []
  for (let count = sentences.length - 1; count >= 1; count--) {
    const lines = wrapText(sentences.slice(0, count).join(' '), width, font, size)
    if (lines.length <= maxLines) return lines
  }
  return []
}

// One line made of pieces joined by `separator`. Pieces are dropped from the
// end until it fits ("Captain, Westlake | 1st place" becomes "Captain, Westlake").
export function fitPieces(pieces: string[], separator: string, width: number, font: FontName, size: number): string {
  const kept = [...pieces]
  while (kept.length > 1 && measure(kept.join(separator), font, size) > width) kept.pop()
  const line = kept.join(separator)
  return measure(line, font, size) <= width ? line : (wrapText(line, width, font, size, 1, false)[0] ?? '')
}
