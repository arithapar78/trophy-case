// Turns the laid-out résumé into a PDF file, by hand, with no library.
// Same idea as pdf.ts (numbered objects plus a table of where each starts),
// with three additions: proportional Helvetica, coloured lines, and a JPEG
// clipped to a circle.

import { encodeWinAnsi, toHexString } from './pdfText'
import { PAGE_HEIGHT, PAGE_WIDTH, type LaidOutResume, type Primitive } from './resumeLayout'

export interface PdfPhoto {
  jpeg: Uint8Array
  width: number
  height: number
  components: 1 | 3 // grey or colour
}

// Reads a JPEG's size and colour type from its header. Returns undefined if
// it is not a JPEG we can place (so the résumé is made without the photo
// rather than with a broken one).
export function readJpeg(bytes: Uint8Array): PdfPhoto | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined
  let i = 2
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return undefined
    const marker = bytes[i + 1]
    if (marker === 0xff) {
      i++
      continue
    }
    const segment = (bytes[i + 2] << 8) | bytes[i + 3]
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isFrame) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6]
      const width = (bytes[i + 7] << 8) | bytes[i + 8]
      const components = bytes[i + 9]
      if (!width || !height || (components !== 1 && components !== 3)) return undefined
      return { jpeg: bytes, width, height, components }
    }
    i += 2 + segment
  }
  return undefined
}

const num = (n: number) => String(Math.round(n * 100) / 100)

function drawCommands(prims: Primitive[], hasPhoto: boolean): string {
  const ops: string[] = []
  for (const p of prims) {
    if (p.kind === 'text') {
      const [r, g, b] = p.color
      ops.push(`BT /${p.bold ? 'F2' : 'F1'} ${num(p.size)} Tf ${num(r)} ${num(g)} ${num(b)} rg ${num(p.x)} ${num(PAGE_HEIGHT - p.y)} Td ${toHexString(encodeWinAnsi(p.text))} Tj ET`)
    } else if (p.kind === 'rule') {
      const [r, g, b] = p.color
      ops.push(`${num(p.width)} w ${num(r)} ${num(g)} ${num(b)} RG ${num(p.x1)} ${num(PAGE_HEIGHT - p.y)} m ${num(p.x2)} ${num(PAGE_HEIGHT - p.y)} l S`)
    } else if (hasPhoto) {
      // A circle is four curves. Clip to it, then draw the picture scaled to its box.
      const { cx, radius: r } = p
      const cy = PAGE_HEIGHT - p.cy
      const k = r * 0.5523
      ops.push(
        'q',
        `${num(cx + r)} ${num(cy)} m`,
        `${num(cx + r)} ${num(cy + k)} ${num(cx + k)} ${num(cy + r)} ${num(cx)} ${num(cy + r)} c`,
        `${num(cx - k)} ${num(cy + r)} ${num(cx - r)} ${num(cy + k)} ${num(cx - r)} ${num(cy)} c`,
        `${num(cx - r)} ${num(cy - k)} ${num(cx - k)} ${num(cy - r)} ${num(cx)} ${num(cy - r)} c`,
        `${num(cx + k)} ${num(cy - r)} ${num(cx + r)} ${num(cy - k)} ${num(cx + r)} ${num(cy)} c`,
        'h W n',
        `${num(r * 2)} 0 0 ${num(r * 2)} ${num(cx - r)} ${num(cy - r)} cm /Im1 Do`,
        'Q',
      )
    }
  }
  return ops.join('\n')
}

export function buildResumePdf(layout: LaidOutResume, photo?: PdfPhoto): Blob {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let length = 0
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data
    chunks.push(bytes)
    length += bytes.length
  }

  // Object numbers: 1 catalog, 2 page list, 3 and 4 fonts, 5 photo (if any), then a page and its content each.
  const firstPageObject = photo ? 6 : 5
  const pageIds = layout.pages.map((_, i) => firstPageObject + i * 2)
  const offsets: number[] = []
  const startObject = (id: number) => {
    offsets[id] = length
    push(`${id} 0 obj\n`)
  }

  push('%PDF-1.4\n')
  startObject(1)
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  startObject(2)
  push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`)
  startObject(3)
  push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')
  startObject(4)
  push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n')
  if (photo) {
    startObject(5)
    push(
      `<< /Type /XObject /Subtype /Image /Width ${photo.width} /Height ${photo.height} /ColorSpace /${photo.components === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${photo.jpeg.length} >>\nstream\n`,
    )
    push(photo.jpeg)
    push('\nendstream\nendobj\n')
  }
  const resources = `<< /Font << /F1 3 0 R /F2 4 0 R >>${photo ? ' /XObject << /Im1 5 0 R >>' : ''} >>`
  layout.pages.forEach((page, i) => {
    const content = drawCommands(page, !!photo)
    startObject(pageIds[i])
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources ${resources} /Contents ${pageIds[i] + 1} 0 R >>\nendobj\n`)
    startObject(pageIds[i] + 1)
    push(`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream\nendobj\n`)
  })

  const objectCount = firstPageObject - 1 + layout.pages.length * 2
  const xrefAt = length
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`
  for (let id = 1; id <= objectCount; id++) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  push(xref)
  push(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}
