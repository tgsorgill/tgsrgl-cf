# tgsrgl · Competitive Programming Analytics Dashboard
## Project Description & System Prompt

---

## What This Project Is

A personal competitive programming analytics dashboard built for a single user — **tgsrgl** — using Next.js 14 (App Router). It pulls data live from the public Codeforces API and transforms it into a suite of charts, insights, and deep behavioral analyses that go far beyond what Codeforces itself shows.

The goal is not to display raw statistics. The goal is to surface **patterns the user doesn't notice**, deliver **honest assessments of what is going wrong**, and provide a **concrete study roadmap** so every practice session is deliberate rather than random.

All times are displayed in **GMT+8** (Asia/Singapore / Asia/Manila).

---

## Architecture

```
cf-dashboard/
├── app/
│   ├── page.tsx                  — Dashboard: rating, charts, tags, insights
│   ├── analysis/page.tsx         — Deep Analysis: harsh truths, roadmap, behavior, struggle, self-discovery
│   ├── contests/page.tsx         — Contest Tracker: calendar, charts, history
│   ├── api/codeforces/route.ts   — Aggregates all CF data server-side
│   └── api/contests/route.ts     — Contest list + history endpoint
├── components/
│   ├── Nav.tsx                   — Sticky top nav (Dashboard / Analysis / Contests)
│   ├── RatingChart.tsx           — Proportional-time rating line chart
│   ├── SolvedOverTimeChart.tsx   — Proportional-time cumulative solved area chart
│   ├── TagDistributionChart.tsx  — Horizontal bar chart of top tags
│   ├── StatCard.tsx              — Single metric tile
│   ├── InsightsPanel.tsx         — Tabular key stats
│   ├── InsightSummary.tsx        — 2–4 auto-generated summary sentences
│   ├── BehaviorPanel.tsx         — Time-of-day bars, consistency, burnout, phase
│   ├── StrugglePanel.tsx         — Weakness map, high-effort solves
│   ├── SelfDiscoveryPanel.tsx    — Difficulty trend, efficiency, avoidance, momentum
│   └── ContestCalendar.tsx       — Monthly calendar: upcoming / participated / skipped
├── lib/
│   ├── codeforces.ts             — CF API fetch wrappers (server-only)
│   ├── dataProcessing.ts         — Pure transforms: rating history, solved over time, tags
│   ├── behaviorAnalysis.ts       — Time-of-day (GMT+8), consistency, burnout, activity phase
│   ├── struggleAnalysis.ts       — Wrong-submission analysis, weakness tags, hard-earned solves
│   ├── selfDiscovery.ts          — 7 deep analyses: difficulty progression, efficiency, avoidance, etc.
│   ├── focusRoadmap.ts           — Algorithmic study roadmap based on rating band
│   ├── insightSummary.ts         — Deterministic sentence generator
│   └── harshTruths.ts            — Blunt positive/negative evaluators
└── types/index.ts                — All shared TypeScript interfaces
```

**No database. No authentication. No external state management.** All data is fetched live from the Codeforces public API on page load and processed in-memory server-side. Next.js `fetch` caches responses for 5 minutes.

---

## Pages

### `/` — Dashboard
The main page for traditional Codeforces data.
- **Header**: avatar, handle, rank badge, platform badge, last-updated time
- **Auto-generated summary**: 2–4 deterministic sentences describing the user's key patterns (strongest topic, best performance time, efficiency trend, momentum)
- **Stat cards**: current rating (with last-contest delta), max rating, total problems solved, contests participated, longest streak, best single-contest gain
- **Rating History chart**: proportional time axis — gaps between points reflect actual elapsed time, so inactive periods show as wide flat stretches
- **Problems Solved Over Time chart**: same proportional axis — flat sections reveal inactivity, steep rises reveal grinding bursts
- **Problem Tags chart**: horizontal bar chart of top 15 tags by solve count, colour-coded
- **Insights panel**: tabular stats including most/least solved tag, avg per day/week, language, worst loss, streak

### `/analysis` — Deep Analysis
Everything non-statistical. Requires more computation but surfaces what the data means.

**1. Reality Check (Harsh Truths)**
Two columns: "What You Are Doing Wrong" and "What You Are Doing Right". Each item has a severity level (CRITICAL / WARNING / GOOD) and a specific, blunt detail. No softening. Examples:
- *"Severely inconsistent practice — consistency score 22/100. You solve in bursts then disappear. Inconsistent practice builds forgetting, not skill."*
- *"Topic avoidance is holding you back — you skip graphs, trees, and dp in contests you participate in."*
- *"High problem volume — 347 unique solves. Volume alone won't win contests, but you have built a real foundation."*
An overall one-sentence verdict sits above both columns.

**2. Focus Roadmap**
Algorithmic study roadmap personalised to the user's current rating band. Shows:
- Current band → target band
- Estimated problems needed to bridge the gap
- Topics already consolidated (green tags)
- Focus items grouped by priority (CRITICAL → HIGH → PREVIEW), each with:
  - Topic name and target rating range
  - Why it's flagged right now
  - Solved count vs target, with a progress bar
  - Direct link to `codeforces.com/problemset?tags=...` pre-filtered and sorted by rating

The catalogue covers 25 algorithmic topics across 5 rating bands (800–2400+). No AI/ML topics — only competitive programming algorithms.

**3. Behavioral Patterns**
- **Time-of-day performance** (GMT+8): horizontal bars for Night/Morning/Afternoon/Evening showing solve count and average problem difficulty per window. Highlights the window where the user solves the hardest problems.
- **Consistency score** (0–100): computed from weekly solve-count variance. High score = even cadence.
- **Burnout events**: count of "5+ active day streak immediately followed by 4+ day gap".
- **Activity phase**: compares recent 4-week average to prior 4-week average — "Ramping Up / Active / Cooling Down / Inactive".

**4. Struggle Intelligence**
- **Weakness map**: top 3 tags by struggle score (attempts × difficulty factor). Shows avg attempts, total solved.
- **High-effort solves**: top 5 hardest-earned ACs with attempt count and CF links.
- Opening summary sentence: "You excel at X, but consistently struggle with Y."

**5. Self-Discovery**
7 deeper analyses the user probably hasn't noticed:
1. **Difficulty progression**: bar chart of solved problems by rating band + trend (progressing / stable / stuck)
2. **Solving efficiency**: monthly avg attempts-before-AC line chart + recent vs all-time comparison + first-attempt success rate by difficulty band
3. **Topic avoidance**: tags that appear often in attempted problems but have low solve rates — flagged as deliberate blind spots
4. **Comeback ability**: % of initially-failed problems eventually solved + persistence score
5. **Overconfidence indicator**: score (0–100) for repeatedly attempting problems above comfort zone with low success
6. **Momentum tracking**: hot/cold streak detection using 7-day rolling solve average — lists recent streaks with dates, lengths, avg per day

### `/contests` — Contest Tracker
- **Stat bar**: contests entered, best gain, worst loss, avg Δ rating, upcoming count, past-2yr count
- **Rating History chart** (proportional): same chart as dashboard — shows the full arc of rating changes with true time spacing
- **Solved Over Time chart** (proportional): shows solve velocity over the user's full history
- **Calendar view** (default): monthly calendar with three event types:
  - **Cyan** — upcoming contests not yet started
  - **Green/red** — contests the user participated in (coloured by rating gain/loss)
  - **Grey** — past CF contests the user did NOT enter (last 2 years)
  - Clicking any day opens a detail modal with: full date/time (GMT+8), duration, rank, rating change, trend, direct CF link, "View Results" and "My Submissions" buttons
  - Upcoming contests starting >24h away link to `codeforces.com/contests`; within 24h link directly to the contest
- **List view**: upcoming cards + sortable history table (newest / best gain / worst)

---

## Key Technical Decisions

**Proportional time axis**: Both `RatingChart` and `SolvedOverTimeChart` use `type="number" scale="time"` on the XAxis with `unixMs` as the data key. This means the horizontal space between two points reflects actual elapsed time — a 6-month gap looks 3× wider than a 2-month gap. This makes inactivity visible in a way that evenly-spaced points never could.

**GMT+8 everywhere**: All timestamps are shifted by +8h before formatting. Time-of-day analysis buckets hours in GMT+8. Contest times throughout the app display GMT+8 with a label.

**No database**: All computation happens server-side at fetch time. Next.js `revalidate: 300` (5 min) caches results so rapid navigation doesn't re-fetch.

**Platform-agnostic types**: `PlatformData` wraps all data under a `platform` field. Adding AtCoder or DMOJ means writing a new API route + data adapters — all chart components and lib functions consume the same normalised types.

---

## Running Locally

```bash
unzip cf-dashboard.zip && cd cf-dashboard
npm install
npm run dev
# → http://localhost:3000
```

No environment variables or database setup required.

---

## System Prompt (for AI assistants continuing this project)

You are extending a Next.js 14 App Router competitive programming analytics dashboard for user **tgsrgl** on Codeforces.

**Project state**: The dashboard has three pages — `/` (dashboard with stats/charts), `/analysis` (harsh truths + focus roadmap + behavioral/struggle/self-discovery analysis), and `/contests` (calendar + proportional charts + full history). All times are in GMT+8.

**Core rules**:
- Never rewrite existing functionality. Only extend it.
- All new lib functions must be pure (no side effects, no API calls).
- New types go in `types/index.ts` as optional fields on `PlatformData` or as standalone interfaces.
- New lib modules go in `lib/`. New components go in `components/`. New API routes in `app/api/`.
- CSS goes in `app/globals.css` — append only, never modify existing rules.
- All timestamps displayed to the user must be in GMT+8.
- Both charts (`RatingChart`, `SolvedOverTimeChart`) use proportional time axes (`type="number" scale="time"` on XAxis with `unixMs`). All new time-series charts should do the same.
- Codeforces API base: `https://codeforces.com/api`. Endpoints used: `user.info`, `user.rating`, `user.status`, `contest.list`.
- No database. No auth. No complex state management.
- Handle is hardcoded as `"tgsrgl"` in API routes.
- When adding new analysis, also update `lib/insightSummary.ts` if it produces a summary-worthy finding, and `lib/harshTruths.ts` if it can produce a positive or negative truth item.

**File map**:
- `lib/dataProcessing.ts` — builds `ratingHistory`, `solvedOverTime`, `tagCounts`, `insights`
- `lib/behaviorAnalysis.ts` — builds `behaviorInsights` (GMT+8 time buckets)
- `lib/struggleAnalysis.ts` — builds `struggleInsights`
- `lib/selfDiscovery.ts` — builds `selfDiscovery` (7 analyses)
- `lib/focusRoadmap.ts` — builds `focusRoadmap` (25-topic algorithmic catalogue)
- `lib/harshTruths.ts` — builds `harshTruths` (positives + negatives)
- `lib/insightSummary.ts` — builds `insightSummary` (2–4 sentences)
- `app/api/codeforces/route.ts` — calls all builders above, returns full `PlatformData`
- `app/api/contests/route.ts` — returns `participated`, `upcoming`, `pastContests`
- `components/ContestCalendar.tsx` — three event kinds: upcoming / participated / skipped

---

## Advanced Analysis — 20 Deep Analyses (added in latest session)

All 20 analyses live at `/analysis` only. They are computed server-side in `lib/advancedAnalysis.ts` and rendered in `components/AdvancedAnalysisPanel.tsx` via 5 category sections.

### Navigation
`components/AnalysisSectionNav.tsx` renders a second sticky bar beneath the main Nav. It lists all 10 sections (5 existing + 5 new) as clickable pill buttons. Uses `IntersectionObserver` to highlight the currently visible section. New (advanced) sections are styled in accent2 (cyan) when active; existing sections in accent (green). All panels have `id` attributes and `scroll-margin-top: 110px` to clear both sticky bars on scroll.

### Category 1 — Learning & Retention (id: `cat-learning`)
- **Re-attempt Behavior** (#1): Groups subs by problem, finds failures, detects cross-session returns (gap > 2h between last fail and first AC). Returns reattempt rate, avg gap days, second-attempt success rate.
- **Retry Persistence Curve** (#13): Counts total attempts per problem (including abandoned). Builds histogram. Marks drop-off point where frequency falls below 30% of the mode.
- **Silent Period Impact** (#15): Finds submission gaps ≥7 days, matches first contest after each gap to its rating delta vs baseline. Verdict: "Improves after breaks" / "Declines after breaks".
- **Learning Lag** (#20): Compares 4-week rolling solve count against rating change 4 weeks later. Shows dual line chart and lag/correlation estimate.

### Category 2 — Mental Game (id: `cat-mental`)
- **Tilt Detection** (#2): Per contest, uses `relativeTimeSeconds` to find first WA, counts distinct problems solved before vs after in proportion to remaining time. Flags collapse events. Outputs tilt score 0–100.
- **Choke Index** (#4): Tracks running max rating. Flags contests where `oldRating ≥ runningMax − 60` as pressure contests. Compares avg delta for pressure vs normal.
- **One Problem Away** (#8): Finds contests where delta was between −60 and 0 — likely flippable with one more solve.
- **Clutch Solves** (#19): ACs with `relativeTimeSeconds ≥ 80%` of estimated contest duration. Shows percentage and top 5.

### Category 3 — Speed & Execution (id: `cat-speed`)
- **Speed vs Accuracy** (#3): Uses `relativeTimeSeconds` as time-to-AC. Median time = fast threshold. 4-quadrant classification with bar chart.
- **Contest Momentum** (#7): Bins ACs into first/middle/last thirds of contest time. Detects early/late/balanced bias.
- **Tag Switching Cost** (#9): Sequences all ACs chronologically. Compares avg attempts for same-tag vs different-tag consecutive solves.
- **Difficulty Jump Behavior** (#18): Sequences rated AC problem difficulties chronologically, computes absolute differences between consecutive solves. Detects gradual/erratic/big-jumps patterns.

### Category 4 — Progress & Efficiency (id: `cat-progress`)
- **Overtraining Detection** (#5): Weekly solve count vs rating gain. Flags weeks where solves ≥ 1.5× avg AND rating gain ≤ 0.
- **Comfort Zone Abuse** (#10): Per solved problem, compares problem rating vs user's rating at time of solve. Farm = problem_rating < user_rating − 200. Tracks all-time and recent (3mo) percentage.
- **Time to First Hard Solve** (#14): Finds first AC at each rating milestone (800, 1000, 1200, ... 2400). Shows date and days-from-start per milestone.
- **Rating Gain Efficiency** (#17): Monthly rating gain / monthly solve count. Line chart. Detects trend and peak/worst months.

### Category 5 — Weak Points (id: `cat-weakpoints`)
- **Dead Zone Rating Band** (#6): Per 200-point band, computes attempts/solve and success rate. Dead zone = highest combined score (high attempts × low success).
- **Contest Quality Score** (#11): Normalises each contest's rating delta into a 0–100 score. Tracks trend over last 8 contests vs historical.
- **False Mastery Detector** (#12): Per tag, splits solves into < 1400 (low) and ≥ 1400 (high) difficulty. Flags tags where first-attempt success rate drops ≥ 30% from low to high.
- **Multi-Attempt Trap Tags** (#16): Ranks tags by total attempts / total solved problems.

### Key implementation notes
- All computations are pure functions in `lib/advancedAnalysis.ts` — the single `buildAdvancedAnalysis()` export takes `CFSubmission[]`, `CFRatingChange[]`, and `currentRating`.
- `relativeTimeSeconds` is used for within-contest timing. Values > 180,000 (50h) are treated as practice/non-contest and skipped.
- `AdvancedAnalysis` is an optional field on `PlatformData` — existing pages that don't use it continue to work.
- The AnalysisSectionNav uses `IntersectionObserver` with thresholds `[0, 0.1, 0.25, 0.5]` to track the most-visible section.
- Adding a 21st analysis: add the type to `types/index.ts`, implement the function in `lib/advancedAnalysis.ts`, add it to `buildAdvancedAnalysis()`, add a card in the appropriate category in `AdvancedAnalysisPanel.tsx`, and add a section to `AnalysisSectionNav.tsx` if a new category is needed.
