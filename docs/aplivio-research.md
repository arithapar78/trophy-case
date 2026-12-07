# Aplivio research (read 2026-12-06)

**How this was done, and its limit.** I had web search and a page reader, not a browser I could drive. So this covers what aplivio.com says publicly. I could **not** sign up and click through the app, so I do **not** have the real intake questions in order or the real screens. Everything below marked *Stated* comes from the public page. *Inferred* is my reading. Anything else is unknown.

Pages read: `aplivio.com` (the home page, the only real page). `/pricing`, `/features`, `/faq`, `/terms`, `/privacy`, `/how-it-works`, `/product`, `/blog` all show "404 Oops! Page not found". The home page's FAQ answers were collapsed and did not load. The sign-up page `aplivio.com/profile` is an app page and was not opened.

## What Aplivio says it does (Stated)

Four steps on the home page:

1. **Build your profile.** "Grades, GPA scale, testing, coursework rigor and activities once, or upload a transcript and let Aplivio pull your AP, IB, Honors and dual-enrollment classes." Result: "a complete profile that every other feature builds on."
2. **See where you actually stand.** Your profile against "each college's published data". Result: "an estimated chance and tier for every school on your list."
3. **An admissions-reader pre-read.** Looks at academics, activities, essays, consistency. Result: "strength scores, risks and ranked next steps."
4. **Money and deadlines.** Scholarship matches and "a dated application timeline."

### Fields visible in its sample screens

Unweighted GPA, Weighted GPA, SAT, Grade, Advanced coursework (e.g. "AP Calculus BC", "IB English HL"), Activities with "yrs" and "hrs/wk". A "Profile completion" percentage (82% in the sample).

### Screens named

Profile, My Schools, Application Intelligence, Scholarships & deadlines.

### Outputs shown

| Output | What the sample shows |
|---|---|
| Chance and tier per school | Northwestern **17.4%** Reach, Boston University **54.2%** Match, Arizona State **96.5%** Safety. Footer: "Estimates based on published admissions data. Not a guarantee." |
| Application Strength | One score (78) with Academics 84, Activities 80, Essays 61, Cohesion 76. Labelled "Not an admission probability." |
| What to improve next | e.g. "Tie your essay back to the robotics work", "Add measurable outcomes to your tutoring role" |
| What could hold you back | e.g. "Activity list is broad but thin on leadership depth" |
| Scholarships | "36 matched", "$412K+", named examples such as Coca-Cola Scholars |
| Deadlines | Dated timeline, e.g. "Northwestern, Early Decision, Nov 1" |
| Premium extras | Activities Lab AI Guidance, Essay Analysis & Feedback, Unlimited Schools & Planning |

### Price (Stated)

- **$29.99 / month**, cancel anytime.
- **$99.99 / year** ($8.33 / month, "Save 72%").
- **Free to start, no credit card**, limited to **one school** (inferred from "Start free with one school").
- Not stated: trial length, refund policy, what the free tier includes beyond one school.

### Claims about size and data

"3k+ colleges", "100k+ users". It names no data source beyond "published admissions data". Terms and privacy text was not readable, so I know nothing about how it stores a student's data, what AI provider it uses, or its age rules.

## Questions Aplivio asks, in order

*Added after Ari's 13 screenshots of `aplivio.com/onboarding` (taken 2026-12-06, 8:31 to 8:32 PM). They are in the repo root as `Screenshot 2026-12-06 at 8.3x.xx PM.heic`.* The page shows a progress bar ("Step n of 11", later "of 12") and **one short screen per group**, mostly tap-to-choose cards, with Back and Continue. Continue stays greyed out until the screen is answered.

| Step | Screen | What it asks (exact options) |
|---|---|---|
| 1 | *(not in the screenshots)* | Unknown. Probably account creation. |
| 2 | **About your school** ("This sets the right grading scale.") | First name (placeholder "e.g. Michael Jackson"); Graduation year (dropdown); Country where you attend school (default United States); State (dropdown) |
| 3 | **Your grades** ("Use your current overall average.") | Grading system (dropdown, "United States (GPA)"); Unweighted GPA on a 0 to 4 slider (required); Weighted GPA (optional) on a 0 to 5 slider, with an x to remove it. Note: "Have a transcript? You can upload it anytime from your Profile, it isn't needed now." |
| 4 | **Course difficulty** ("Select every type you've taken or are taking.") | Tick any of: AP, IB, Honors, A Levels, Dual Enrollment, Other, None. Then "About how many in total?": 1 to 2, 3 to 5, 6 to 8, 9 or more |
| 5 | **Testing** ("Where are you with the SAT or ACT?") | One of: I have an SAT score, I have an ACT score, I have both, Applying test optional, Planning to test, Not sure yet. **No score values are asked here.** |
| 6 | **Academic interests** ("What would you like to study?") | Intended major (search box) or "I'm undecided"; "How sure are you?": Certain, Considering multiple majors, Undecided |
| 7 | **College search** ("Do you already have colleges in mind?") | Yes, A few, Help me find colleges, I haven't started. *(Answering adds a step: the next screen says "of 12".)* |
| 8 | **College preferences** ("Two quick choices to point you in the right direction.") | Preferred location: Close to home, In my state/region, Anywhere in my country, Open to studying abroad, No preference. What matters most: Cost, Location, Ranking, Campus life, Major strength, School size |
| 9 | **Activities snapshot** ("Clubs, sports, jobs, volunteering, family duties: it all counts.") | About how many meaningful activities: None yet, 1 to 2, 3 to 5, 6 to 9, 10 or more. Your strongest activity (optional, "A sentence or two is plenty"). Note: "You can build out all your activities later in Activities Lab." |
| 10 | **Application stage** ("Where are you right now?") | Exploring, Building my list, Working on essays, Preparing applications, Already applying. "Are you applying this academic year?": Yes, No, Not sure |
| 11 | **Main priorities** ("What do you want the most help with? Choose up to 3.") | Admission chances, College recommendations, Activities, Essays, Scholarships, Deadlines, Overall application strength |
| 12 | **Biggest concern** ("What worries you most about applying?") | Grades, Test scores, Activities, Essays, Affordability, Choosing schools, Missing deadlines, Not knowing where to start. Button reads **Finish**. |
| after | **"Building your personalized college plan"** | A progress screen: "Analyzing GPA", "Analyzing intended major", "Building your personalized college plan", with a "Plan preview" card ("Academic profile, 0.92 GPA analyzed", the rest blurred). |

**What the screenshots show about Aplivio's approach**

- The intake is **short and shallow on purpose**: about 11 taps-and-choices screens. It asks the *type* and *count* of hard courses, not each course; whether you have a test score, not the score; a count of activities and one sentence, not the list. Detail comes later ("upload a transcript from your Profile", "build out activities in Activities Lab").
- It asks **no money questions** (budget, aid), **no school type or curriculum** beyond country, no class rank, and **nothing sensitive** (no first-generation, legacy, citizenship).
- It asks several **motivation questions** that we had not listed: how sure you are about a major, where you are in the process, whether you are applying this year, top 3 priorities, biggest concern. These cost nothing to ask and let the app lead with what the student cares about.
- Its progress bar is good: it tells a 15-year-old exactly how long this is.
- Things I noticed that I would **not** copy: the GPA is asked on a slider (hard to set exactly with a thumb); the analysis screen displayed "0.92 GPA analyzed" while the Unweighted GPA control in the previous screenshot still showed "-", which looks like a bug or a made-up number. We never show a value the student did not give.
- Not captured: step 1, anything after the analysis screen, the My Schools screen, and the paywall. Those remain unknown.

## What Trophy Case should copy, do better, and skip

### Copy (these are good ideas and not unique to them)

- **One short screen per group, a progress bar, big tap targets, Back and Continue.** (From the screenshots.)
- **A quick start that is genuinely quick**, with detail added later. Our request lists far more than Aplivio asks up front; asking all of it before showing anything would lose a 15-year-old at screen 3. See the "core" and "more detail" split in REQUIREMENTS Phase 20.
- The motivation questions: how sure about a major, application stage, applying this year, top 3 priorities, biggest concern.

- Chance **and tier** per school, with the plain footer "an estimate, not a guarantee."
- One profile that every other feature reads from.
- Transcript upload that reads AP/IB/Honors/dual-enrollment classes, then lets the student confirm.
- A short "what to improve next" list.
- A dated timeline.

### Do better

- **Reuse the achievements already saved.** Aplivio makes students type activities with years and hours. Trophy Case already has them, with photos as proof. This is the real advantage, and it is the part of the request I most agree with.
- **Ranges, never decimals.** "17.4%" and "96.5%" look precise and are not. Show "roughly 10 to 20 percent" and a tier. This is also safer for a 14-year-old reading it.
- **Show the formula in plain words** ("your SAT is above the school's middle 50%, so this helps"). Aplivio names no method.
- **Keep it on the phone.** Aplivio's privacy page returned 404, so a parent cannot even read its policy. Ours stays on the device and the policy exists.
- **Sources on every number** (year, link). Aplivio only says "published data".
- **Honest gaps.** Where a school publishes no GPA data, say so.

### Skip (for now)

- **Scholarship matching.** "Verified" scholarship databases are a data-sourcing business of their own. We have no legal free source, and a wrong deadline hurts a family. Not in this phase.
- **Essay "scores"** like Essays 61. A made-up number on a child's writing is the least defensible output. Give written feedback, no score.
- **A single Application Strength score.** Same reason; invites obsession. Revisit only if students ask.
- **Per-school decimal odds** (above).
- **"100k users" style marketing.** Not evidence for us.

## Competitors seen in passing (from search, not verified)

Borderless "Kai" (described as a free AI college counselor), Arzo, Apply Genius (free with in-app purchases), Collegize (listed at $39.99/month by a third-party directory), CounselMore and Kaplan's AI advisor. This is an **active and crowded** space, and at least one competitor is free. See the strategy notes in the chat summary; I have not studied any of them.
