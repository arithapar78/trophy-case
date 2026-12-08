import { useState } from 'react'
import { QuietButton } from './HelperFields'
import { formatDate } from '../lib/dates'
import { studyPlan } from '../lib/studyPlan'
import { TEST_NAMES, datesSource, factsFor, factsNeedRefresh, upcomingApWindows, upcomingTestDates, type Fact, type FactSource } from '../lib/testFacts'

function Source({ source }: { source: FactSource }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-xs text-accent-ink underline">
      Source ({source.year}, checked {source.checkedOn})
    </a>
  )
}

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <ul className="mt-2 flex flex-col gap-2">
      {facts.map((f) => (
        <li key={f.text} className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10" data-testid="test-fact">
          {f.text}
          <br />
          <Source source={f.source} />
        </li>
      ))}
    </ul>
  )
}

// Test information that was confirmed on an official page, test dates that
// have not passed, and a study plan worked out from the weeks left.
export default function HelperTests({ onClose }: { onClose: () => void }) {
  const now = new Date()
  const sat = upcomingTestDates('sat', now)
  const act = upcomingTestDates('act', now)
  const ap = upcomingApWindows(now)
  const [chosen, setChosen] = useState('')
  const plan = chosen ? studyPlan(chosen, now) : undefined

  return (
    <div className="flex flex-col gap-4" data-testid="helper-tests">
      <QuietButton onClick={onClose} testId="tests-back">Back</QuietButton>
      <h3 className="text-base font-semibold">Tests: what we confirmed</h3>
      {factsNeedRefresh(now) && (
        <p className="rounded-2xl bg-ink/[0.03] p-3 text-sm ring-1 ring-ink/10" data-testid="facts-refresh">These test dates need a refresh. Check the official pages linked below.</p>
      )}
      <p className="text-sm text-ink/70">Every line below was read on the official page linked under it. Whether a school wants test scores, or uses superscores, is the school's choice: check its own page.</p>

      {(['sat', 'act'] as const).map((kind) => {
        const dates = kind === 'sat' ? sat : act
        return (
          <section key={kind} data-testid={`tests-${kind}`}>
            <h4 className="text-sm font-semibold">{TEST_NAMES[kind]}</h4>
            <Facts facts={factsFor(kind)} />
            <p className="mt-3 text-sm font-medium">Test dates still ahead</p>
            {dates.length === 0 ? (
              <p className="text-sm text-ink/60">None left in our list.</p>
            ) : (
              <ul className="text-sm text-ink/80" data-testid={`dates-${kind}`}>
                {dates.map((d) => (
                  <li key={d.date}>
                    • {formatDate(d.date)} (sign up by {formatDate(d.deadline)}{d.deadline < now.toISOString().slice(0, 10) ? ', which has passed' : ''})
                  </li>
                ))}
              </ul>
            )}
            <Source source={datesSource(kind)} />
          </section>
        )
      })}

      <section data-testid="tests-ap">
        <h4 className="text-sm font-semibold">AP Exams</h4>
        <Facts facts={factsFor('ap')} />
        <p className="mt-3 text-sm font-medium">May 2027 exam weeks</p>
        {ap.length === 0 ? (
          <p className="text-sm text-ink/60">None left in our list.</p>
        ) : (
          <ul className="text-sm text-ink/80" data-testid="dates-ap">
            {ap.map((w) => (
              <li key={w.start}>• {formatDate(w.start)} to {formatDate(w.end)}</li>
            ))}
          </ul>
        )}
        <Source source={datesSource('ap')} />
      </section>

      <section data-testid="study-plan">
        <h4 className="text-sm font-semibold">Study plan</h4>
        <p className="text-sm text-ink/70">Pick a test date. The plan is simple arithmetic from the weeks left. It makes no promise about your score.</p>
        <select value={chosen} onChange={(e) => setChosen(e.target.value)} aria-label="Test date" data-testid="study-date" className="mt-2 min-h-11 w-full rounded-xl bg-surface px-3 text-base ring-1 ring-ink/15">
          <option value="">Choose a date</option>
          {sat.map((d) => (
            <option key={`sat-${d.date}`} value={d.date}>SAT, {formatDate(d.date)}</option>
          ))}
          {act.map((d) => (
            <option key={`act-${d.date}`} value={d.date}>ACT, {formatDate(d.date)}</option>
          ))}
        </select>
        {chosen && !plan && <p className="mt-2 text-sm text-ink/70">That date is too close or past, so there is no plan to make.</p>}
        {plan && (
          <div className="mt-3" data-testid="study-weeks-box">
            <p className="text-sm font-medium" data-testid="study-summary">{plan.weeksLeft >= 1 ? `${plan.weeksLeft} week${plan.weeksLeft === 1 ? '' : 's'} left` : `${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left`}, with {plan.fullTests} full practice test{plan.fullTests === 1 ? '' : 's'}.</p>
            <ol className="mt-2 flex flex-col gap-2">
              {plan.weeks.map((w) => (
                <li key={w.week} className="rounded-2xl bg-surface p-3 text-sm ring-1 ring-ink/15" data-testid="study-week">
                  <span className="font-semibold">Week {w.week}: </span>
                  {w.text}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  )
}
