// How achievement categories are titled on a résumé, and in what order the
// sections go. No imports: the server uses this file too (see gotcha 1).

// A custom category keeps its own name.
export const SECTION_FOR_CATEGORY: Record<string, string> = {
  School: 'Academics',
  Sports: 'Athletics',
  Arts: 'Arts',
  'Community Service': 'Volunteering',
  Work: 'Experience',
  'Clubs & Leadership': 'Leadership',
  Awards: 'Honors & Awards',
  Other: 'Additional Activities',
}

// Sections in the order a reader expects; customs follow, then "Additional Activities".
export const SECTION_ORDER = ['Experience', 'Leadership', 'Honors & Awards', 'Academics', 'Athletics', 'Arts', 'Volunteering']
export const LAST_SECTION = 'Additional Activities'

export function sectionNameFor(category: string): string {
  return SECTION_FOR_CATEGORY[category] ?? category
}

// Every section name an entry may be put in, given the user's categories.
export function allowedSections(categories: readonly string[]): string[] {
  const names = new Set<string>([...SECTION_ORDER, LAST_SECTION])
  for (const c of categories) names.add(sectionNameFor(c))
  return [...names]
}
