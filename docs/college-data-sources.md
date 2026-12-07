# College data sources and SAT/ACT facts (research, 2026-12-06)

Rule for everything below: *Verified* = I read it on the official page or in the official file. *Unverified* = I could not read it; do not build on it until checked. No number is ever filled in to close a gap.

## 1. United States

### Source A: College Scorecard (U.S. Department of Education). Verified

- API: `https://api.data.gov/ed/collegescorecard/v1/schools`. Needs a key (emailed after a form). Cost is not stated on the page; no fee is mentioned.
- Limit **1,000 requests per IP per hour**; `per_page` max **100**.
- **Better route for us: the bulk file**, one download, no key, no rate limit: `Most-Recent-Cohorts-Institution_<date>.zip` (24 MB) from `https://collegescorecard.ed.gov/data/`. The data page was last updated **2026-11-02**. A refresh script can download this instead of paging an API. (Proposal: use the bulk file; ask Ari.)
- **Licence: not stated on the pages I read.** US federal data is generally not copyrighted, but I have not confirmed the notice. To check before shipping: the ed.gov Notices page linked from the data page.
- Missing values are `NULL`, `PS` (privacy suppressed) or `NA`. They must become "empty", never zero.

**Column names, checked against the real file** (CSV header of the 2026-11-02 download, 6,272 rows):

| We need | Column |
|---|---|
| Id, name, city, state, website | `UNITID`, `INSTNM`, `CITY`, `STABBR`, `INSTURL` |
| Net price calculator page | `NPCURL` |
| Public / private nonprofit / for-profit | `CONTROL` (1, 2, 3) |
| Bachelor's-predominant | `PREDDEG` = 3 |
| Still operating | `CURROPER` = 1 |
| Admission rate | `ADM_RATE` |
| SAT 25th/75th | `SATVR25`, `SATVR75`, `SATMT25`, `SATMT75` (reading-writing, math); `SAT_AVG` |
| ACT composite 25th/75th | `ACTCM25`, `ACTCM75` |
| Undergraduates | `UGDS` |
| Tuition in / out of state | `TUITIONFEE_IN`, `TUITIONFEE_OUT` |
| Average net price | `NPT4_PUB`, `NPT4_PRIV` |
| Graduation rate (4-year) | `C150_4` |
| First-year retention | `RET_FT4` |
| Setting | `LOCALE`, `REGION` |
| Test policy (coded 1/3/5/NA) | `ADMCON7` (meaning of codes **unverified**) |

**Coverage (counted from that file):** 1,935 operating schools whose main award is the bachelor's degree. Of those: admission rate present for **1,579**; SAT or ACT middle-50% present for **about 1,008 of those with an admission rate**; **571** have an admission rate but no test scores (test-optional/blind or too few reporters). So a chance estimate that needs test scores can be done for about **1,000** US schools, and a rougher one (admission rate and GPA only) for about 1,579.

### Source B: IPEDS (NCES). Partly verified

- Admissions (ADM) is a survey component; downloads are CSV via the Data Center (Complete Data Files). The page that lists the files would not load for the reader (too many redirects), so file names are unverified.
- Terms not stated on pages read. Most Scorecard admissions fields originate from IPEDS, so **Scorecard alone covers what we need**; I recommend skipping IPEDS for now (fewer things to understand).

### Source C: Common Data Sets, for GPA and class rank. Mostly unverified

- `commondataset.org` refused the reader (HTTP 403), so I could not confirm the template. From memory (not verified), Section C holds test scores, class rank and average high school GPA, with the average GPA item around C11. **Check against the official template PDF before coding.**
- Each school publishes its own CDS, usually as a PDF on its institutional-research page, in different layouts. Some are image scans or behind a login.
- Honest estimate: getting GPA for ~300 schools is **a manual, per-school job** (find the PDF, read one number, record URL and year). It cannot be done by a clean script. Realistic plan: start with about 50 schools to prove the value, using facts we read ourselves and a URL for each, then grow. Facts like a GPA figure are not copyrightable, but I have no verified statement from the CDS initiative, so for each school we store the number, the year and the link, and nothing else.
- Fallback when a school has no GPA: leave it empty; the chance formula then says "less certain" (see requirements).

## 2. Outside the United States

**The honest summary:** I found almost no legal, free, machine-readable source of *per-university entry requirements or acceptance rates* for any of the 13 countries. Most official sites refused the reader or were not checked. That is a finding, not a shortfall of effort. Cross-country entry requirements are something we would mostly have to **write by hand from each university's own public page**, with a URL and year, and that does not scale to 12 countries at once.

| Country | What I could confirm | Usable? |
|---|---|---|
| **UK** | UCAS end-of-cycle CSVs are CC BY 4.0 (UCAS terms clause 5.7); but they are applicant/acceptance statistics by provider, not per-course entry grades. UCAS forbids building a database by downloading the website (clause 5.6). DfE statistics are Open Government Licence v3.0 (quoted from the DfE page; the licence page itself returned 403). Cambridge publishes applications, offers and acceptances per cycle; its licence is not stated. Oxford's page returned 403. | Partly: provider-level numbers under CC BY. Entry grades: write by hand from each university's own page. |
| **Canada** | Statistics Canada Open Licence verified (attribution, no implied endorsement). It is national statistics, not per-university admissions. Universities Canada/CUDO timed out. | Licence yes, data no. |
| **India** | JoSAA runs seat allocation for 138 institutes (IITs, NITs and more) and publishes opening/closing ranks, but its terms grant no reuse permission and I did not open the rank page. NIRF returned 403. | **No**, until JoSAA or NIRF terms are confirmed. |
| **Australia** | QILT has surveys (student experience, graduate outcomes), no admissions data seen. TEQSA, the Department of Education, UAC: timed out or not fetched. | Unverified. |
| **Ireland** | CAO publishes offers, acceptances and points as spreadsheets; footer says "All Rights Reserved", copyright page not read. HEA has downloadable data (contents unverified). | Not until copyright read. |
| **Netherlands** | Studiekeuze123 lists all recognised programmes; no reuse licence on the homepage. DUO open data covers counts and addresses. | Unverified. |
| **Germany, Switzerland, Japan, South Korea, UAE, Singapore, Hong Kong** | Sites refused, timed out, were empty, or only gave a list of institutions with "All rights reserved" footers. | **None confirmed.** |
| **Worldwide list of universities** | Hipo `world_universities_and_domains.json`: MIT licence, names, countries, web pages. The company that made it closed in 2023 and the README names no upstream source. Wikidata structured data is CC0. | A **list of names and websites** only: usable, but verify. No admissions numbers. |

**Consequence for the plan** (a recommendation, for Ari to decide): ship **US first** (real data, about 1,000 schools with estimates), then **UK** (entry requirements written by hand for the top ~40 with source links, plus Oxford/Cambridge once licence is checked). Treat the other 11 countries as "list + link to the university's own admissions page" until someone confirms a source. Asking for all 13 at once would force us either to skip the "never invent" rule or to ship empty cards.

## 3. SAT, ACT, AP: current official facts

Read from the official pages on 2026-12-06. Anything not on those pages is marked as such.

### Digital SAT (College Board)
- Two sections: **Reading and Writing 64 minutes (54 questions)**, **Math 70 minutes (44 questions)**, total **2 hours 14 minutes**, with a 10-minute break between sections. *(/whats-on-the-test/structure)*
- Each section has two modules, **32 minutes each** (Reading and Writing) and **35 minutes each** (Math). The second module is easier or harder depending on how you did on the first; each module has 20 to 25 scored questions and 2 unscored pretest questions. Students can go back and change answers **within** a module only. *(/how-scores-are-calculated)*
- Scored **400 to 1600**; sections 200 to 800. College Board benchmarks: **480** Reading and Writing, **530** Math.
- Math has some typed-in (non-multiple-choice) answers.
- **2026-27 weekend test dates:** Oct 3, Nov 7, Dec 5 (2026), **Mar 6, May 1, Jun 5 (2027)**. Registration closes about two weeks before. Registration was shown as open for "all remaining fall 2026 and all spring 2027 dates". *(/dates-deadlines)*
- School-day windows: PSAT/NMSQT and PSAT 8/9 **Oct 1 to 30, 2026**; PSAT 10 **Mar 1 to Apr 30, 2027**.
- **Not found on the pages I could read (so not to be stated as fact yet):** that the **Desmos** calculator is built in and allowed on every math question (very widely reported, but the official test-design page returned 404; to be confirmed against a College Board page), Score Choice, College Board's position on superscoring (superscoring is a school policy), PSAT question counts.

### ACT
- **Composite = average of English, Math and Reading**, rounded to the nearest whole number. **Science is optional and no longer in the Composite**: ACT began phasing it out for online national testing in April 2025, and from **September 2025** all ACT tests used the new calculation. *(/understanding-your-scores and its FAQ)*
- Scores 1 to 36; Writing 2 to 12, optional, not in the composite.
- Question counts listed: English 40, Math 41, Reading 27, Science 34 (these are scored questions; field-test questions are extra: +10, +4, +9, +6).
- **ACT Superscore** = average of your best English, Math and Reading from all dates; "many colleges accept" it.
- **2026-27 dates:** Sep 19, Oct 17, Dec 12 (2026), Feb 27, Apr 10, Jun 12, Jul 10 (2027). Seven a year. Which are online vs paper is **not stated**.
- **Not found:** minutes per section and total time (the format page returned 404). **Do not quote ACT timings until a page is read.**

### AP
- Scored **1 to 5**; many US colleges give credit or placement for **3 and above** (each college decides).
- **2027 exams: May 3 to 7 and May 10 to 14**, in schools. Your school's AP coordinator sets exact times.
- Exam format (question counts, times) was **not** on the pages I read.

### Where these facts will live in the app
In a small file `src/data/testing/` with a `source`, `sourceYear` and URL on each fact, and a **"checked on" date**, because test formats and dates change every year. Dates become out of date after June 2027 and must be refreshed.

## 4. Other facts and rules that matter

- **Aplivio and legal terms**: not readable (see aplivio-research.md).
- **Rankings** (US News, Niche, QS, Times Higher Education): not copied; a link only.
- **Minors:** the 13-to-18 range matches our age gate; nothing in this feature changes what is stored on the server. Intake answers stay in Dexie.


## Score ranges used by the intake (checked 2026-12-07)

| Test | Range the app checks | Source |
|---|---|---|
| PSAT/NMSQT | total 320 to 1520 (sections 160 to 760, not asked) | https://satsuite.collegeboard.org/psat-nmsqt/scores/understanding-scores |
| TOEFL iBT | 1 to 6 in half steps for tests since 21 Jan 2026; 0 to 120 for older tests (a comparable 0 to 120 is shown alongside until Jan 2028) | https://www.ets.org/toefl/test-takers/ibt/scores/understand-scores.html and https://www.ets.org/toefl/institutions/ibt/score-scale-update.html |
| IELTS | bands 0 to 9, whole and half bands | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail (the 0 to 9 range is read from the band descriptions, not one sentence) |
| Duolingo English Test | 10 to 160 | Duolingo's own blog, https://blog.englishtest.duolingo.com/how-is-the-duolingo-english-test-scored/ ("on a 10-160 scale, in 5-point increments"). Its score pages returned no text. The app checks the range only, not the 5-point steps. |
