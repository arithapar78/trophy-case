// Decides where everything goes on the résumé pages. Pure maths, no
// browser and no PDF in here, so it can be tested: it takes the words and
// returns, for each page, a list of "draw this text / this line / this
// photo here". resumePdf.ts turns that list into a file.
//
// y is measured down from the top of the page, in points (1/72 inch).

import { fitPieces, fitSentences, measure, wrapText } from './pdfText'

export const PAGE_WIDTH = 612 // US Letter
export const PAGE_HEIGHT = 792
export const MARGIN_X = 54
export const MARGIN_TOP = 54
export const MARGIN_BOTTOM = 54
export const CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN_X
export const MAX_PAGES = 2

type Color = [number, number, number]
const INK: Color = [0.13, 0.13, 0.13]
const MUTED: Color = [0.38, 0.38, 0.38]
const ACCENT: Color = [0.706, 0.325, 0.035] // the app's amber, darkened so it reads on white

export interface ResumeEntry {
  title: string
  date: string // "May 2026"
  facts: string[] // role and organisation, result: joined with "|" on one line
  note: string // a sentence or two; whole sentences only, never cut with "..."
}

export interface ResumeSection {
  title: string
  entries: ResumeEntry[]
}

export interface ResumeModel {
  name: string
  contact: string
  headline: string
  showPhoto: boolean
  summary: string
  sections: ResumeSection[]
}

export type Primitive =
  | { kind: 'text'; x: number; y: number; text: string; bold: boolean; size: number; color: Color }
  | { kind: 'rule'; x1: number; x2: number; y: number; width: number; color: Color }
  | { kind: 'photo'; cx: number; cy: number; radius: number }

export interface LaidOutResume {
  pages: Primitive[][]
}

const PHOTO_SIZE = 60
const NAME_SIZE = 24
const TITLE_SIZE = 11
const DETAIL_SIZE = 10
const DATE_SIZE = 10
const HEADING_SIZE = 10.5
const TITLE_LINE = 14
const DETAIL_LINE = 12.5
const ENTRY_GAP = 8
const HEADING_BEFORE = 12
const HEADING_TEXT = 11
const HEADING_RULE_GAP = 4
const HEADING_AFTER = 7

// A line of text sits with its baseline a bit below the top of its row.
const baselineOf = (rowTop: number, size: number) => rowTop + size * 0.85

export function layoutResume(model: ResumeModel): LaidOutResume {
  const pages: Primitive[][] = [[]]
  const bottom = PAGE_HEIGHT - MARGIN_BOTTOM
  let y = MARGIN_TOP
  const add = (p: Primitive) => pages[pages.length - 1].push(p)
  const newPage = () => {
    pages.push([])
    y = MARGIN_TOP
  }
  const atTop = () => y === MARGIN_TOP

  // ---- Header: name, contact line, headline, and optionally a round photo ----
  const textWidth = CONTENT_WIDTH - (model.showPhoto ? PHOTO_SIZE + 16 : 0)
  const nameLines = model.name ? wrapText(model.name, textWidth, 'bold', NAME_SIZE, 2, false) : []
  const contactLines = model.contact ? wrapText(model.contact, textWidth, 'regular', 9.5, 3, false) : []
  const headlineLines = model.headline ? wrapText(model.headline, textWidth, 'regular', 11, 2, false) : []
  if (nameLines.length || contactLines.length || headlineLines.length || model.showPhoto) {
    let hy = y
    for (const line of nameLines) {
      add({ kind: 'text', x: MARGIN_X, y: baselineOf(hy, NAME_SIZE), text: line, bold: true, size: NAME_SIZE, color: ACCENT })
      hy += 28
    }
    if (nameLines.length) hy += 2
    for (const line of contactLines) {
      add({ kind: 'text', x: MARGIN_X, y: baselineOf(hy, 9.5), text: line, bold: false, size: 9.5, color: MUTED })
      hy += 13
    }
    if (contactLines.length) hy += 3
    for (const line of headlineLines) {
      add({ kind: 'text', x: MARGIN_X, y: baselineOf(hy, 11), text: line, bold: false, size: 11, color: INK })
      hy += 15
    }
    const textBottom = hy
    if (model.showPhoto) {
      add({ kind: 'photo', cx: MARGIN_X + CONTENT_WIDTH - PHOTO_SIZE / 2, cy: y + PHOTO_SIZE / 2, radius: PHOTO_SIZE / 2 })
    }
    y = Math.max(textBottom, model.showPhoto ? y + PHOTO_SIZE : y) + 6
    add({ kind: 'rule', x1: MARGIN_X, x2: MARGIN_X + CONTENT_WIDTH, y, width: 1.2, color: ACCENT })
    y += 6
  }

  // ---- Sections ----
  const headingHeight = (withSpaceBefore: boolean) => (withSpaceBefore ? HEADING_BEFORE : 0) + HEADING_TEXT + HEADING_RULE_GAP + HEADING_AFTER

  function drawHeading(title: string) {
    if (!atTop()) y += HEADING_BEFORE
    add({ kind: 'text', x: MARGIN_X, y: baselineOf(y, HEADING_SIZE), text: title.toUpperCase(), bold: true, size: HEADING_SIZE, color: ACCENT })
    y += HEADING_TEXT + HEADING_RULE_GAP
    add({ kind: 'rule', x1: MARGIN_X, x2: MARGIN_X + CONTENT_WIDTH, y, width: 0.5, color: ACCENT })
    y += HEADING_AFTER
  }

  // The summary reads as a section with one paragraph.
  const summaryLines = model.summary ? fitSentences(model.summary, CONTENT_WIDTH, 'regular', DETAIL_SIZE + 0.5, 5) : []

  function placeBlocks(title: string, blocks: { height: number; draw: () => void }[]) {
    blocks.forEach((block, i) => {
      // The heading never sits alone at the bottom: it must fit with its first block.
      const needed = block.height + (i === 0 ? headingHeight(!atTop()) : 0)
      let continued = false
      if (y + needed > bottom && !atTop()) {
        newPage()
        continued = i > 0
      }
      if (i === 0 || continued) drawHeading(continued ? `${title} (continued)` : title)
      block.draw()
    })
  }

  if (summaryLines.length) {
    const height = summaryLines.length * 14 + ENTRY_GAP
    placeBlocks('Summary', [
      {
        height,
        draw: () => {
          for (const line of summaryLines) {
            add({ kind: 'text', x: MARGIN_X, y: baselineOf(y, DETAIL_SIZE + 0.5), text: line, bold: false, size: DETAIL_SIZE + 0.5, color: INK })
            y += 14
          }
          y += ENTRY_GAP
        },
      },
    ])
  }

  for (const section of model.sections) {
    const blocks = section.entries.map((entry) => {
      const dateWidth = measure(entry.date, 'regular', DATE_SIZE)
      const titleLines = wrapText(entry.title, CONTENT_WIDTH - dateWidth - 14, 'bold', TITLE_SIZE, 2, false)
      // Up to two lines of detail in all: one line of "who and result", then whole sentences of the note.
      const detailLines: string[] = []
      const factsLine = fitPieces(entry.facts, ' | ', CONTENT_WIDTH, 'regular', DETAIL_SIZE)
      if (factsLine) detailLines.push(factsLine)
      detailLines.push(...fitSentences(entry.note, CONTENT_WIDTH, 'regular', DETAIL_SIZE, 2 - detailLines.length))
      const height = titleLines.length * TITLE_LINE + detailLines.length * DETAIL_LINE + ENTRY_GAP
      return {
        height,
        draw: () => {
          titleLines.forEach((line, i) => {
            add({ kind: 'text', x: MARGIN_X, y: baselineOf(y + i * TITLE_LINE, TITLE_SIZE), text: line, bold: true, size: TITLE_SIZE, color: INK })
          })
          add({
            kind: 'text',
            x: MARGIN_X + CONTENT_WIDTH - dateWidth,
            y: baselineOf(y, TITLE_SIZE),
            text: entry.date,
            bold: false,
            size: DATE_SIZE,
            color: MUTED,
          })
          y += titleLines.length * TITLE_LINE
          for (const line of detailLines) {
            add({ kind: 'text', x: MARGIN_X, y: baselineOf(y, DETAIL_SIZE), text: line, bold: false, size: DETAIL_SIZE, color: INK })
            y += DETAIL_LINE
          }
          y += ENTRY_GAP
        },
      }
    })
    placeBlocks(section.title, blocks)
  }

  return { pages }
}
