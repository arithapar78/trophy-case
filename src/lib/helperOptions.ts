// Phase 20, Feature 39: the words on the intake screens. Each list pairs the
// stored value (what validation.ts checks) with what the student reads.

export interface Option<T extends string = string> {
  value: T
  label: string
}

const o = <T extends string>(value: T, label: string): Option<T> => ({ value, label })

export const SCALE_OPTIONS = [
  o('4.0', '4.0 scale'),
  o('5.0', '5.0 scale'),
  o('100', '100 points'),
  o('percentage', 'Percentage'),
  o('ib45', 'IB (out of 45)'),
  o('other', 'Something else'),
]

export const SCHOOL_TYPE_OPTIONS = [o('public', 'Public'), o('private', 'Private'), o('international', 'International'), o('homeschool', 'Homeschool')]

export const CURRICULUM_OPTIONS = [o('us', 'US high school'), o('ib', 'IB'), o('a-levels', 'A-levels'), o('cbse-icse', 'CBSE / ICSE'), o('other', 'Other')]

export const TEST_STATUS_OPTIONS = [o('taken', 'I have a score'), o('planned', 'Planning to take it'), o('none', 'Not taking it')]

export const SURE_OPTIONS = [o('sure', 'Pretty sure'), o('considering', 'Considering a few'), o('undecided', 'Undecided')]

export const SIZE_OPTIONS = [o('small', 'Small'), o('medium', 'Medium'), o('large', 'Large'), o('any', 'No preference')]

export const SETTING_OPTIONS = [o('city', 'City'), o('suburb', 'Suburb'), o('town', 'Town'), o('rural', 'Rural'), o('any', 'No preference')]

export const YES_NO_UNSURE_OPTIONS = [o('yes', 'Yes'), o('no', 'No'), o('unsure', 'Not sure')]

export const EARLY_OPTIONS = [o('early-decision', 'Early decision'), o('early-action', 'Early action'), o('regular', 'Regular only'), o('unsure', 'Not sure')]

export const MATTERS_OPTIONS = [o('cost', 'Cost'), o('location', 'Location'), o('campus-life', 'Campus life'), o('major-strength', 'Strong in my major'), o('size', 'School size')]

export const STAGE_OPTIONS = [
  o('exploring', 'Just exploring'),
  o('building-list', 'Building my list'),
  o('essays', 'Working on essays'),
  o('preparing', 'Preparing applications'),
  o('applying', 'Already applying'),
]

export const HELP_OPTIONS = [
  o('chances', 'My chances'),
  o('colleges', 'Finding colleges'),
  o('activities', 'Activities'),
  o('essays', 'Essays'),
  o('tests', 'SAT / ACT'),
  o('deadlines', 'Staying on time'),
  o('courses', 'Choosing courses'),
]

export const WORRY_OPTIONS = [
  o('grades', 'My grades'),
  o('tests', 'Test scores'),
  o('activities', 'My activities'),
  o('essays', 'Essays'),
  o('cost', 'Cost'),
  o('choosing', 'Choosing schools'),
  o('deadlines', 'Missing deadlines'),
  o('where-to-start', 'Not knowing where to start'),
]

// Suggestions only: a student can type any major.
export const MAJOR_SUGGESTIONS = [
  'Biology', 'Chemistry', 'Physics', 'Mathematics', 'Computer Science', 'Engineering', 'Mechanical Engineering',
  'Electrical Engineering', 'Data Science', 'Psychology', 'Neuroscience', 'Nursing', 'Pre-med', 'Public Health',
  'Business', 'Economics', 'Finance', 'Marketing', 'Accounting', 'Political Science', 'International Relations',
  'History', 'English', 'Philosophy', 'Sociology', 'Education', 'Communications', 'Journalism', 'Art', 'Design',
  'Architecture', 'Music', 'Theatre', 'Film', 'Environmental Science', 'Law (pre-law)', 'Languages', 'Undecided',
]

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia',
  'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine',
  'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
  'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia',
  'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
]

// The countries the college data covers, plus the places students often say.
export const COUNTRY_SUGGESTIONS = [
  'United States', 'United Kingdom', 'Canada', 'India', 'Australia', 'Singapore', 'Hong Kong', 'Ireland', 'Netherlands',
  'Germany', 'Switzerland', 'Japan', 'South Korea', 'United Arab Emirates',
]
