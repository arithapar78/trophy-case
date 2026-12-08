// Phase 20, Feature 41.2: what to do in each grade. Written by us as plain,
// relative advice ("spring of 11th grade"). No dates and no school deadlines:
// we have no verified source for those. The only real dates in the Helper are
// the confirmed test dates in testFacts.ts, and each school's own page has its
// own deadlines.

export interface TimelineItem {
  when: string
  text: string
}

export const TIMELINE: Record<9 | 10 | 11 | 12, TimelineItem[]> = {
  9: [
    { when: 'All year', text: 'Settle in and get good grades. Your 9th grade classes count.' },
    { when: 'All year', text: 'Try a few activities, then pick the ones you actually like and stick with them.' },
    { when: 'Summer', text: 'Do something you enjoy: a job, a program, a project, volunteering or a course.' },
  ],
  10: [
    { when: 'Fall', text: 'Ask your counselor which advanced courses your school offers for next year.' },
    { when: 'All year', text: 'Take on a bigger role in one activity you care about.' },
    { when: 'Spring', text: 'Consider taking the PSAT if your school offers it.' },
    { when: 'Summer', text: 'Keep reading, and try a program, job or project you would be proud to describe.' },
  ],
  11: [
    { when: 'Fall', text: 'Take the PSAT/NMSQT if your school offers it, and look at your SAT and ACT options.' },
    { when: 'Winter to spring', text: 'Take the SAT or ACT. Leave time to take it again if you want to.' },
    { when: 'Spring', text: 'Take your AP exams. Build a first list of schools and visit if you can.' },
    { when: 'Spring', text: 'Ask two teachers who know you well if they would write you a letter.' },
    { when: 'Summer', text: 'Start your main essay and draft your activity list.' },
  ],
  12: [
    { when: 'Early fall', text: 'Finish your school list and check each school\'s own page for its deadlines.' },
    { when: 'Fall', text: 'Finish your essays, ask for your letters, and send your applications before each deadline.' },
    { when: 'Winter', text: 'Send in any financial aid forms your schools ask for. Check each school\'s page for what and when.' },
    { when: 'Spring', text: 'Compare your offers and costs, then decide.' },
  ],
}

export function isTimelineGrade(grade: number): grade is 9 | 10 | 11 | 12 {
  return grade >= 9 && grade <= 12
}
