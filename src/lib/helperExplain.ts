// Phase 20, Feature 40.10: the phone's side of the list explanation. It builds
// the request (numbers and public school names only), sends it only when the
// student taps, and falls back to plain computed sentences for any school the
// AI did not explain acceptably.

import { postAi } from './aiClient'
import { getToken } from './account'
import { AiSignInRequiredError } from './aiClient'
import type { HelperExplainRequest, HelperExplainResponse, HelperExplainSchool } from './aiTypes'
import type { StudentNumbers, UsedInput } from './chances'
import type { EstimateOf, RatedCollege } from './collegeList'
import type { ActivityCounts } from './helperActivities'
import type { HelperProfile } from './helperTypes'

const USED_WORDS: Record<UsedInput['key'], string> = {
  admissionRate: "the school's admission rate",
  sat: 'your SAT',
  act: 'your ACT',
  gpa: 'your GPA',
  rigor: 'your courses',
  activities: 'your activities',
}

// Our own sentence, built only from what the formula did. No AI.
export function computedExplanation(estimate: EstimateOf): string {
  const used = estimate.used.map((u) => USED_WORDS[u.key])
  const start = `This estimate used ${used.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`
  const left = estimate.notUsed.length > 0 ? ` ${estimate.notUsed.join(' ')}` : ''
  return `${start}${left}`
}

export function rangesOf(rated: RatedCollege[]): (RatedCollege & { estimate: EstimateOf })[] {
  return rated.filter((r): r is RatedCollege & { estimate: EstimateOf } => r.estimate.kind === 'estimate' && r.estimate.tier !== undefined)
}

export function buildExplainRequest(student: StudentNumbers, profile: HelperProfile, activities: ActivityCounts, shown: RatedCollege[]): HelperExplainRequest {
  const schools: HelperExplainSchool[] = rangesOf(shown).map((r, i) => ({
    n: i + 1,
    name: r.college.name,
    tier: r.estimate.tier!,
    range: r.estimate.label,
    used: r.estimate.used.map((u) => u.key),
    notUsed: r.estimate.notUsed,
  }))
  return {
    mode: 'helper',
    student: {
      gradYear: profile.gradYear,
      gpaScale: student.gpaScale,
      gpaUnweighted: student.gpaUnweighted,
      gpaWeighted: student.gpaWeighted,
      satReadingWriting: student.satReadingWriting,
      satMath: student.satMath,
      actComposite: student.actComposite,
      courses: student.coursesEntered,
      advancedCourses: student.advancedCourses,
      activitiesByTier: { '1': activities.byTier[1], '2': activities.byTier[2], '3': activities.byTier[3], '4': activities.byTier[4] },
      majors: profile.majors ?? [],
    },
    schools,
  }
}

// One AI use, only when asked. Throws AiSignInRequiredError (without sending
// anything) when nobody is signed in.
export async function explainListWithAi(request: HelperExplainRequest): Promise<Extract<HelperExplainResponse, { ok: true }>> {
  if (!getToken()) throw new AiSignInRequiredError('Sign in to use AI.')
  return postAi<Extract<HelperExplainResponse, { ok: true }>>('/api/summary', request)
}
