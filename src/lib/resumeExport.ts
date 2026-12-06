// The one function the Me tab calls: words in, PDF file out.

import { planResume, type ResumeInput } from './resume'
import { layoutResume } from './resumeLayout'
import { buildResumePdf, readJpeg } from './resumePdf'

export async function makeResumePdf(input: ResumeInput, headshot?: Blob): Promise<Blob> {
  const plan = planResume(input)
  const photo = input.showPhoto && headshot ? readJpeg(new Uint8Array(await headshot.arrayBuffer())) : undefined
  // If the photo can't be read, leave the header without it rather than a gap.
  const model = photo || !input.showPhoto ? plan.model : planResume({ ...input, showPhoto: false }).model
  return buildResumePdf(layoutResume(model), photo)
}
