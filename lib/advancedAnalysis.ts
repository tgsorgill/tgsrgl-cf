// lib/advancedAnalysis.ts
// 20 deep-analysis functions grouped into 5 categories.
// All functions are pure — no side effects, no API calls.
// Input: CFSubmission[], CFRatingChange[], currentRating

import { format, differenceInDays, startOfWeek, subWeeks } from "date-fns";
import type {
  CFSubmission, CFRatingChange,
  AdvancedAnalysis,
  ReattemptBehavior, RetryPersistenceCurve, SilentPeriodImpact, LearningLag,
  TiltAnalysis, TiltEvent, ChokeIndex, OneProblemAway, ClutchAnalysis, ClutchSolve,
  SpeedAccuracyProfile, SpeedQuadrant, ContestMomentumAnalysis,
  TagSwitchingCost, DifficultyJumpAnalysis,
  OvertainingAnalysis, ComfortZoneAbuse, TimeToFirstHard, RatingGainEfficiency,
  DeadZoneAnalysis, DeadZoneBand, ContestQualityScore, FalseMasteryResult, MultiAttemptTrapTag,
} from "@/types";

// ════════════════════════════════════════════════════════════════════════════
// Shared helpers
// ════════════════════════════════════════════════════════════════════════════

const toDate = (s: number) => new Date(s * 1000);
type ProbKey = string;
const pKey = (s: CFSubmission): ProbKey =>
  `${s.problem.contestId ?? "gp"}-${s.problem.index}-${s.problem.name}`;

/** Group submissions by problem key, oldest-first within each group */
function groupByProblem(subs: CFSubmission[]): Map<ProbKey, CFSubmission[]> {
  const sorted = [...subs].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
  const map = new Map<ProbKey, CFSubmission[]>();
  for (const s of sorted) {
    if (!map.has(pKey(s))) map.set(pKey(s), []);
    map.get(pKey(s))!.push(s);
  }
  return map;
}

/** Group contest submissions by contestId */
function groupByContest(subs: CFSubmission[]): Map<number, CFSubmission[]> {
  const map = new Map<number, CFSubmission[]>();
  for (const s of subs) {
    if (!s.contestId) continue;
    if (!map.has(s.contestId)) map.set(s.contestId, []);
    map.get(s.contestId)!.push(s);
  }
  return map;
}

/** Rating difficulty bands */
const BANDS_200 = [
  { band: "800–999",   min: 800,  max: 999  },
  { band: "1000–1199", min: 1000, max: 1199 },
  { band: "1200–1399", min: 1200, max: 1399 },
  { band: "1400–1599", min: 1400, max: 1599 },
  { band: "1600–1799", min: 1600, max: 1799 },
  { band: "1800–1999", min: 1800, max: 1999 },
  { band: "2000–2199", min: 2000, max: 2199 },
  { band: "2200+",     min: 2200, max: 9999 },
];

function getBand200(rating: number): string | null {
  return BANDS_200.find((b) => rating >= b.min && rating <= b.max)?.band ?? null;
}

function avg(arr: number[]): number {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function median(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 1: Learning & Retention
// ════════════════════════════════════════════════════════════════════════════

// ── 1. Re-attempt Behavior ────────────────────────────────────────────────────
function buildReattempt(subs: CFSubmission[]): ReattemptBehavior {
  const grouped = groupByProblem(subs);
  let failedAndLeft = 0, failedAndReturned = 0, returnedSucceeded = 0;
  const gaps: number[] = [];
  const topReattempted: ReattemptBehavior["topReattempted"] = [];

  for (const [, problemSubs] of grouped) {
    const firstAC = problemSubs.findIndex((s) => s.verdict === "OK");
    const hasFailure = problemSubs.some((s) => s.verdict !== "OK");
    if (!hasFailure) continue;

    if (firstAC === -1) { failedAndLeft++; continue; }

    // Find the latest failure before the first AC
    const lastFailBeforeAC = problemSubs.slice(0, firstAC).at(-1);
    if (!lastFailBeforeAC) { failedAndLeft++; continue; }

    // Check for a "return": gap > 2h between last failure and first AC
    const gapSec = problemSubs[firstAC].creationTimeSeconds - lastFailBeforeAC.creationTimeSeconds;
    const gapDays = gapSec / 86400;

    if (gapDays > 0.083) { // > 2h
      failedAndReturned++;
      returnedSucceeded++;
      gaps.push(gapDays);
      if (topReattempted.length < 5) {
        topReattempted.push({
          name: problemSubs[0].problem.name,
          tags: problemSubs[0].problem.tags,
          gapDays: parseFloat(gapDays.toFixed(1)),
          succeeded: true,
        });
      }
    } else {
      failedAndLeft++;
    }
  }

  const total = failedAndLeft + failedAndReturned;
  return {
    reattemptRate:             total > 0 ? Math.round((failedAndReturned / total) * 100) : 0,
    avgGapDays:                parseFloat(avg(gaps).toFixed(1)),
    secondAttemptSuccessRate:  failedAndReturned > 0 ? Math.round((returnedSucceeded / failedAndReturned) * 100) : 0,
    topReattempted: topReattempted.sort((a, b) => b.gapDays - a.gapDays).slice(0, 5),
  };
}

// ── 13. Retry Persistence Curve ───────────────────────────────────────────────
function buildRetryPersistence(subs: CFSubmission[]): RetryPersistenceCurve {
  const grouped = groupByProblem(subs);
  const attemptCounts: number[] = [];

  for (const [, problemSubs] of grouped) {
    const hasAC = problemSubs.some((s) => s.verdict === "OK");
    if (!hasAC) {
      // abandoned — count all subs as the attempts
      attemptCounts.push(problemSubs.length);
    } else {
      attemptCounts.push(problemSubs.findIndex((s) => s.verdict === "OK") + 1);
    }
  }

  if (!attemptCounts.length) {
    return { histogram: [], dropOffPoint: 0, medianAttempts: 0, maxAttempts: 0 };
  }

  const max = Math.max(...attemptCounts);
  const histogram: { attempts: number; count: number }[] = [];
  for (let i = 1; i <= Math.min(max, 15); i++) {
    histogram.push({ attempts: i, count: attemptCounts.filter((c) => c === i).length });
  }
  if (max > 15) {
    histogram.push({ attempts: 16, count: attemptCounts.filter((c) => c > 15).length });
  }

  // Drop-off: first attempt count where frequency < 30% of mode
  const mode = Math.max(...histogram.map((h) => h.count));
  const dropOff = histogram.find((h) => h.count < mode * 0.3)?.attempts ?? max;

  return {
    histogram,
    dropOffPoint: dropOff,
    medianAttempts: median(attemptCounts),
    maxAttempts:    max,
  };
}

// ── 15. Silent Period Impact ───────────────────────────────────────────────────
function buildSilentPeriod(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): SilentPeriodImpact {
  if (!subs.length || ratingChanges.length < 3) {
    return { periods: [], avgAfterGapDelta: 0, longestGapDays: 0, verdict: "Insufficient data" };
  }

  // Find submission gaps > 7 days
  const sorted = [...subs].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
  const gaps: { gapDays: number; gapEndTs: number }[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const g = differenceInDays(toDate(sorted[i].creationTimeSeconds), toDate(sorted[i - 1].creationTimeSeconds));
    if (g >= 7) gaps.push({ gapDays: g, gapEndTs: sorted[i].creationTimeSeconds });
  }

  const baselineDeltas = ratingChanges.map((c) => c.newRating - c.oldRating);
  const baseline = avg(baselineDeltas);
  const periods: SilentPeriodImpact["periods"] = [];

  for (const gap of gaps.slice(0, 8)) {
    // Find first contest AFTER gap ended
    const firstContest = ratingChanges.find(
      (c) => c.ratingUpdateTimeSeconds >= gap.gapEndTs
    );
    if (!firstContest) continue;

    // Find last contest BEFORE gap
    const lastContest = [...ratingChanges]
      .reverse()
      .find((c) => c.ratingUpdateTimeSeconds < gap.gapEndTs - gap.gapDays * 86400);

    periods.push({
      gapDays:     gap.gapDays,
      beforeDelta: lastContest ? lastContest.newRating - lastContest.oldRating : 0,
      afterDelta:  firstContest.newRating - firstContest.oldRating,
      date:        format(toDate(gap.gapEndTs), "yyyy-MM-dd"),
    });
  }

  const afterDeltas = periods.map((p) => p.afterDelta);
  const avgAfter    = avg(afterDeltas);
  let verdict = "No clear effect";
  if (afterDeltas.length >= 2) {
    if (avgAfter > baseline + 20)  verdict = "You tend to perform better after breaks";
    else if (avgAfter < baseline - 20) verdict = "Performance drops after long inactivity";
  }

  return {
    periods,
    avgAfterGapDelta: Math.round(avgAfter),
    longestGapDays:   gaps.length ? Math.max(...gaps.map((g) => g.gapDays)) : 0,
    verdict,
  };
}

// ── 20. Learning Lag ──────────────────────────────────────────────────────────
function buildLearningLag(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): LearningLag {
  if (subs.length < 20 || ratingChanges.length < 5) {
    return { estimatedLagWeeks: 0, chart: [], verdict: "Insufficient data" };
  }

  // Build weekly solve count
  const weekSolves = new Map<string, number>();
  const solved = [...subs]
    .filter((s) => s.verdict === "OK")
    .sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
  for (const s of solved) {
    const wk = format(startOfWeek(toDate(s.creationTimeSeconds)), "yyyy-'W'ww");
    weekSolves.set(wk, (weekSolves.get(wk) ?? 0) + 1);
  }

  // Build weekly rating gain
  const weekRating = new Map<string, number>();
  for (const c of ratingChanges) {
    const wk = format(startOfWeek(toDate(c.ratingUpdateTimeSeconds)), "yyyy-'W'ww");
    weekRating.set(wk, (weekRating.get(wk) ?? 0) + (c.newRating - c.oldRating));
  }

  const weeks = Array.from(weekSolves.keys()).sort();
  const LAG = 4; // try 4-week lag

  const chart = weeks.slice(0, -LAG).map((wk, i) => {
    const futureWk = weeks[i + LAG];
    return {
      week:            wk,
      solves:          weekSolves.get(wk) ?? 0,
      futureRatingGain: weekRating.get(futureWk) ?? 0,
    };
  }).filter((p) => p.solves > 0).slice(-20);

  // Simple correlation
  const xs = chart.map((p) => p.solves);
  const ys = chart.map((p) => p.futureRatingGain);
  const mx = avg(xs), my = avg(ys);
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  const den = Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0) * ys.reduce((s, y) => s + (y - my) ** 2, 0));
  const corr = den > 0 ? num / den : 0;

  let verdict = "Practice and rating gains appear unrelated";
  if (corr > 0.35) verdict = `Solving more problems correlates with rating gains ~${LAG} weeks later`;
  else if (corr < -0.2) verdict = "High solve weeks sometimes precede rating drops — quality over quantity";

  return { estimatedLagWeeks: LAG, chart, verdict };
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 2: Mental Game
// ════════════════════════════════════════════════════════════════════════════

// ── 2. Tilt Detection ─────────────────────────────────────────────────────────
function buildTilt(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): TiltAnalysis {
  const contestMap = groupByContest(subs);
  const ratingMap  = new Map(ratingChanges.map((c) => [c.contestId, c.newRating - c.oldRating]));
  const events: TiltEvent[] = [];

  for (const [cid, contestSubs] of contestMap) {
    const byTime = [...contestSubs]
      .filter((s) => s.relativeTimeSeconds !== undefined && s.relativeTimeSeconds < 1e8)
      .sort((a, b) => (a.relativeTimeSeconds ?? 0) - (b.relativeTimeSeconds ?? 0));

    if (byTime.length < 3) continue;

    const firstWAIdx = byTime.findIndex((s) => s.verdict !== "OK");
    if (firstWAIdx <= 0) continue;

    const firstWATime  = byTime[firstWAIdx].relativeTimeSeconds ?? 0;
    const beforeSubset = byTime.slice(0, firstWAIdx);
    const afterSubset  = byTime.slice(firstWAIdx + 1);

    // Count distinct problems solved in each segment
    const solvedBefore = new Set(beforeSubset.filter((s) => s.verdict === "OK").map(pKey)).size;
    const solvedAfter  = new Set(afterSubset.filter((s) => s.verdict === "OK").map(pKey)).size;

    // Tilt = substantially worse solve rate after first WA
    const timeBeforePct = firstWATime / ((byTime.at(-1)?.relativeTimeSeconds ?? firstWATime) || 1);
    const expectedAfter = solvedBefore > 0
      ? solvedBefore * ((1 - timeBeforePct) / (timeBeforePct || 0.01))
      : 0;

    if (solvedBefore >= 1 && solvedAfter < expectedAfter * 0.5) {
      const dropPct = expectedAfter > 0
        ? Math.round(((expectedAfter - solvedAfter) / expectedAfter) * 100)
        : 0;
      const rc = ratingChanges.find((c) => c.contestId === cid);
      events.push({
        contestId:      cid,
        contestName:    rc?.contestName ?? `Contest ${cid}`,
        solvesBeforeWA: solvedBefore,
        solvesAfterWA:  solvedAfter,
        dropPct,
        ratingDelta:    ratingMap.get(cid) ?? 0,
      });
    }
  }

  const drops = events.map((e) => e.dropPct);
  return {
    events: events.sort((a, b) => b.dropPct - a.dropPct).slice(0, 6),
    tiltRate: contestMap.size > 0 ? Math.round((events.length / contestMap.size) * 100) : 0,
    avgDropAfterFirstWA: drops.length ? Math.round(avg(drops)) : 0,
    score:               Math.min(100, Math.round((events.length / Math.max(1, contestMap.size)) * 200)),
  };
}

// ── 4. Choke Index ────────────────────────────────────────────────────────────
function buildChokeIndex(ratingChanges: CFRatingChange[]): ChokeIndex {
  if (ratingChanges.length < 5) {
    return { pressureContests: [], normalAvgDelta: 0, pressureAvgDelta: 0, chokeScore: 0, verdict: "Insufficient data" };
  }

  let runningMax = ratingChanges[0].oldRating;
  const pressureContests: ChokeIndex["pressureContests"] = [];
  const normalDeltas: number[] = [];
  const pressureDeltas: number[] = [];

  for (const c of ratingChanges) {
    const delta = c.newRating - c.oldRating;
    const isPressure = c.oldRating >= runningMax - 60 && runningMax > 0;

    if (isPressure) {
      pressureContests.push({ contestId: c.contestId, name: c.contestName, ratingAtTime: c.oldRating, delta });
      pressureDeltas.push(delta);
    } else {
      normalDeltas.push(delta);
    }
    if (c.newRating > runningMax) runningMax = c.newRating;
  }

  const normalAvg   = avg(normalDeltas);
  const pressureAvg = avg(pressureDeltas);
  const chokeScore  = pressureDeltas.length > 0 && pressureAvg < normalAvg - 15
    ? Math.min(100, Math.round(((normalAvg - pressureAvg) / Math.max(1, Math.abs(normalAvg))) * 100))
    : 0;

  let verdict = "You perform consistently regardless of stakes";
  if (chokeScore >= 50) verdict = "Significant choking under pressure — you underperform near your peak";
  else if (chokeScore >= 25) verdict = "Mild pressure effect — slightly worse near rating milestones";

  return {
    pressureContests: pressureContests.slice(-5),
    normalAvgDelta:   Math.round(normalAvg),
    pressureAvgDelta: Math.round(pressureAvg),
    chokeScore,
    verdict,
  };
}

// ── 8. One Problem Away ───────────────────────────────────────────────────────
function buildOneProblemAway(ratingChanges: CFRatingChange[]): OneProblemAway {
  // Contests where delta was negative but small (-60 to -5): likely one more solve flips it
  const examples: OneProblemAway["examples"] = ratingChanges
    .filter((c) => c.newRating - c.oldRating >= -60 && c.newRating - c.oldRating < 0)
    .map((c) => ({
      contestId:   c.contestId,
      name:        c.contestName,
      actualDelta: c.newRating - c.oldRating,
      rank:        c.rank,
    }))
    .sort((a, b) => b.actualDelta - a.actualDelta)
    .slice(0, 6);

  const estimatedMissed = examples.reduce((s, e) => s + Math.abs(e.actualDelta) + 20, 0);

  return {
    count: examples.length,
    examples,
    estimatedMissedRating: estimatedMissed,
  };
}

// ── 19. Clutch Solves ─────────────────────────────────────────────────────────
function buildClutch(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): ClutchAnalysis {
  const ratingMap    = new Map(ratingChanges.map((c) => [c.contestId, c]));
  const contestDurs  = new Map<number, number>(); // estimate contest duration from submissions

  // Estimate contest duration per contest: max relativeTimeSeconds seen
  for (const s of subs) {
    if (!s.contestId || !s.relativeTimeSeconds || s.relativeTimeSeconds > 1.8e5) continue;
    const cur = contestDurs.get(s.contestId) ?? 0;
    if (s.relativeTimeSeconds > cur) contestDurs.set(s.contestId, s.relativeTimeSeconds);
  }

  const clutchSolves: ClutchSolve[] = [];
  let totalContestAC = 0;
  let clutchCount    = 0;

  for (const s of subs) {
    if (s.verdict !== "OK" || !s.contestId || !s.relativeTimeSeconds) continue;
    if (s.relativeTimeSeconds > 1.8e5) continue; // not a real contest

    const dur = contestDurs.get(s.contestId) ?? 0;
    if (dur < 600) continue;

    const pct     = (s.relativeTimeSeconds / dur) * 100;
    const rcEntry = ratingMap.get(s.contestId);
    totalContestAC++;

    if (pct >= 80) {
      clutchCount++;
      if (clutchSolves.length < 8) {
        clutchSolves.push({
          problemName:    s.problem.name,
          contestId:      s.contestId,
          contestName:    rcEntry?.contestName ?? `Contest ${s.contestId}`,
          relativeTimePct: Math.round(pct),
          ratingGain:     rcEntry ? rcEntry.newRating - rcEntry.oldRating : 0,
        });
      }
    }
  }

  return {
    solves:      clutchSolves.sort((a, b) => b.relativeTimePct - a.relativeTimePct).slice(0, 5),
    clutchRate:  totalContestAC > 0 ? Math.round((clutchCount / totalContestAC) * 100) : 0,
    biggest:     clutchSolves.reduce(
      (best, s) => (s.relativeTimePct > (best?.relativeTimePct ?? 0) ? s : best),
      null as ClutchSolve | null
    ),
  };
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 3: Speed & Execution
// ════════════════════════════════════════════════════════════════════════════

// ── 3. Speed vs Accuracy Profile ──────────────────────────────────────────────
function buildSpeedAccuracy(subs: CFSubmission[]): SpeedAccuracyProfile {
  type Point = { timeMin: number; attempts: number };
  const points: Point[] = [];
  const grouped = groupByProblem(subs);

  for (const [, problemSubs] of grouped) {
    const acIdx = problemSubs.findIndex((s) => s.verdict === "OK");
    if (acIdx === -1) continue;
    const rel = problemSubs[acIdx].relativeTimeSeconds;
    if (!rel || rel > 1.8e5) continue;
    points.push({ timeMin: rel / 60, attempts: acIdx + 1 });
  }

  if (points.length < 5) {
    return {
      quadrant:         "Slow & Struggling",
      avgTimeToSolveMin: 0,
      avgAttemptsPerSolve: 0,
      fastThresholdMin:  30,
      quadrantCounts:    [],
    };
  }

  const times    = points.map((p) => p.timeMin);
  const attempts = points.map((p) => p.attempts);
  const medTime  = median(times);
  const medAtts  = median(attempts);
  const fastThreshold = medTime;

  const classify = (p: Point): SpeedQuadrant => {
    const fast   = p.timeMin <= fastThreshold;
    const precise = p.attempts <= 1;
    if (fast  && precise)  return "Fast & Accurate";
    if (fast  && !precise) return "Fast & Sloppy";
    if (!fast && precise)  return "Slow & Accurate";
    return "Slow & Struggling";
  };

  const counts = new Map<SpeedQuadrant, number>();
  for (const p of points) {
    const q = classify(p);
    counts.set(q, (counts.get(q) ?? 0) + 1);
  }

  // Dominant quadrant
  const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];

  return {
    quadrant: dominant,
    avgTimeToSolveMin:   Math.round(avg(times)),
    avgAttemptsPerSolve: parseFloat(avg(attempts).toFixed(2)),
    fastThresholdMin:    Math.round(fastThreshold),
    quadrantCounts: (["Fast & Accurate","Fast & Sloppy","Slow & Accurate","Slow & Struggling"] as SpeedQuadrant[])
      .map((label) => ({ label, count: counts.get(label) ?? 0 })),
  };
}

// ── 7. Contest Momentum ────────────────────────────────────────────────────────
function buildContestMomentum(subs: CFSubmission[]): ContestMomentumAnalysis {
  const contestDurs = new Map<number, number>();
  for (const s of subs) {
    if (!s.contestId || !s.relativeTimeSeconds || s.relativeTimeSeconds > 1.8e5) continue;
    const cur = contestDurs.get(s.contestId) ?? 0;
    if (s.relativeTimeSeconds > cur) contestDurs.set(s.contestId, s.relativeTimeSeconds);
  }

  let early = 0, mid = 0, late = 0;
  for (const s of subs) {
    if (s.verdict !== "OK" || !s.contestId || !s.relativeTimeSeconds) continue;
    const dur = contestDurs.get(s.contestId) ?? 0;
    if (dur < 600) continue;
    const pct = s.relativeTimeSeconds / dur;
    if (pct < 0.33) early++;
    else if (pct < 0.67) mid++;
    else late++;
  }

  const total = early + mid + late || 1;
  const distribution: ContestMomentumAnalysis["distribution"] = [
    { phase: "early", label: "First Third",  count: early, pct: Math.round((early / total) * 100) },
    { phase: "mid",   label: "Middle Third", count: mid,   pct: Math.round((mid   / total) * 100) },
    { phase: "late",  label: "Final Third",  count: late,  pct: Math.round((late  / total) * 100) },
  ];

  let bias: "early" | "late" | "balanced" = "balanced";
  let verdict = "You solve problems evenly throughout contests";
  if (early > mid * 1.5 && early > late * 1.5) {
    bias = "early";
    verdict = "You solve most problems early — strong contest opener";
  } else if (late > mid * 1.5 && late > early * 1.5) {
    bias = "late";
    verdict = "You're a slow starter — more warmup or practice on A/B problems could help";
  }

  return { distribution, bias, verdict };
}

// ── 9. Tag Switching Cost ─────────────────────────────────────────────────────
function buildTagSwitching(subs: CFSubmission[]): TagSwitchingCost {
  const grouped = groupByProblem(subs);
  const acs: { tags: string[]; attempts: number; ts: number }[] = [];

  for (const [, problemSubs] of grouped) {
    const acIdx = problemSubs.findIndex((s) => s.verdict === "OK");
    if (acIdx === -1) continue;
    acs.push({
      tags:     problemSubs[0].problem.tags,
      attempts: acIdx + 1,
      ts:       problemSubs[acIdx].creationTimeSeconds,
    });
  }
  acs.sort((a, b) => a.ts - b.ts);

  const sameAttempts: number[] = [];
  const diffAttempts: number[] = [];
  const transitionMap = new Map<string, number[]>();

  for (let i = 1; i < acs.length; i++) {
    const prev = acs[i - 1], curr = acs[i];
    const sharedTag = prev.tags.some((t) => curr.tags.includes(t));
    if (sharedTag) {
      sameAttempts.push(curr.attempts);
    } else {
      diffAttempts.push(curr.attempts);
      // Record worst transitions
      const fromTag = prev.tags[0] ?? "other";
      const toTag   = curr.tags[0] ?? "other";
      const key     = `${fromTag} → ${toTag}`;
      if (!transitionMap.has(key)) transitionMap.set(key, []);
      transitionMap.get(key)!.push(curr.attempts);
    }
  }

  const worst = Array.from(transitionMap.entries())
    .filter(([, atts]) => atts.length >= 2)
    .map(([key, atts]) => {
      const [from, to] = key.split(" → ");
      return { from: from ?? "", to: to ?? "", avgAttempts: parseFloat(avg(atts).toFixed(2)) };
    })
    .sort((a, b) => b.avgAttempts - a.avgAttempts)
    .slice(0, 4);

  const sa = avg(sameAttempts);
  const da = avg(diffAttempts);
  const cost = da - sa;
  let verdict = "Topic switching has no meaningful cost for you";
  if (cost > 0.5) verdict = `Switching topics costs you ~${cost.toFixed(1)} extra attempts per problem`;
  else if (cost < -0.3) verdict = "You actually perform better when switching topics";

  return {
    sameTagAvgAttempts: parseFloat(sa.toFixed(2)),
    diffTagAvgAttempts: parseFloat(da.toFixed(2)),
    switchCost:         parseFloat(cost.toFixed(2)),
    worstTransitions:   worst,
    verdict,
  };
}

// ── 18. Difficulty Jump Behavior ──────────────────────────────────────────────
function buildDifficultyJump(subs: CFSubmission[]): DifficultyJumpAnalysis {
  const grouped = groupByProblem(subs);
  const solvedRatings: { rating: number; ts: number }[] = [];

  for (const [, problemSubs] of grouped) {
    const ac = problemSubs.find((s) => s.verdict === "OK");
    if (!ac?.problem.rating) continue;
    solvedRatings.push({ rating: ac.problem.rating, ts: ac.creationTimeSeconds });
  }
  solvedRatings.sort((a, b) => a.ts - b.ts);

  if (solvedRatings.length < 5) {
    return { avgJumpSize: 0, jumpVariance: 0, histogram: [], pattern: "gradual", verdict: "Insufficient data" };
  }

  const jumps: number[] = [];
  for (let i = 1; i < solvedRatings.length; i++) {
    jumps.push(Math.abs(solvedRatings[i].rating - solvedRatings[i - 1].rating));
  }

  const avgJump = avg(jumps);
  const variance = avg(jumps.map((j) => (j - avgJump) ** 2));

  const buckets = [
    { range: "0–100",   min: 0,    max: 100  },
    { range: "100–300", min: 100,  max: 300  },
    { range: "300–600", min: 300,  max: 600  },
    { range: "600+",    min: 600,  max: 9999 },
  ];
  const histogram = buckets.map((b) => ({
    range: b.range,
    count: jumps.filter((j) => j >= b.min && j < b.max).length,
  }));

  let pattern: DifficultyJumpAnalysis["pattern"] = "gradual";
  let verdict = "You progress through difficulty levels smoothly";
  if (variance > 80000) {
    pattern = "erratic";
    verdict = "Your difficulty selection is highly erratic — you jump from very easy to very hard randomly";
  } else if (avgJump > 350) {
    pattern = "big-jumps";
    verdict = "You make large difficulty jumps — consider smaller steps for more consistent progress";
  }

  return { avgJumpSize: Math.round(avgJump), jumpVariance: Math.round(variance), histogram, pattern, verdict };
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 4: Progress & Efficiency
// ════════════════════════════════════════════════════════════════════════════

// ── 5. Overtraining Detection ─────────────────────────────────────────────────
function buildOvertraining(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): OvertainingAnalysis {
  const weekSolves = new Map<string, number>();
  for (const s of subs) {
    if (s.verdict !== "OK") continue;
    const wk = format(startOfWeek(toDate(s.creationTimeSeconds)), "yyyy-'W'ww");
    weekSolves.set(wk, (weekSolves.get(wk) ?? 0) + 1);
  }

  const weekRating = new Map<string, number>();
  for (const c of ratingChanges) {
    const wk = format(startOfWeek(toDate(c.ratingUpdateTimeSeconds)), "yyyy-'W'ww");
    weekRating.set(wk, (weekRating.get(wk) ?? 0) + (c.newRating - c.oldRating));
  }

  const allSolveCounts = Array.from(weekSolves.values());
  const avgSolves      = avg(allSolveCounts);
  const highThreshold  = avgSolves * 1.5;

  const periods: OvertainingAnalysis["periods"] = [];
  let overtainedWeeks = 0;

  for (const [wk, solves] of weekSolves) {
    const ratingGain = weekRating.get(wk) ?? 0;
    const efficient  = !(solves >= highThreshold && ratingGain <= 0);
    periods.push({ weekStart: wk, solvesPerWeek: solves, ratingGain, efficient });
    if (!efficient) overtainedWeeks++;
  }

  periods.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  const recentPeriods = periods.slice(-16);

  let verdict = "Your practice efficiency looks reasonable";
  if (overtainedWeeks > periods.length * 0.35) {
    verdict = "You frequently over-grind with no rating payoff — focus on harder problems or contest review";
  } else if (overtainedWeeks === 0) {
    verdict = "Every high-solve week has corresponded to rating gains";
  }

  return { periods: recentPeriods, overtainedWeeks, verdict };
}

// ── 10. Comfort Zone Abuse ────────────────────────────────────────────────────
function buildComfortZoneAbuse(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): ComfortZoneAbuse {
  if (!subs.length) {
    return { comfortZonePct: 0, recentComfortZonePct: 0, totalFarmSolves: 0, verdict: "Insufficient data" };
  }

  // Build a rating-at-time lookup
  const rcSorted = [...ratingChanges].sort((a, b) => a.ratingUpdateTimeSeconds - b.ratingUpdateTimeSeconds);
  function ratingAtTime(ts: number): number {
    let rating = rcSorted[0]?.oldRating ?? 1200;
    for (const c of rcSorted) {
      if (c.ratingUpdateTimeSeconds <= ts) rating = c.newRating;
      else break;
    }
    return rating;
  }

  const grouped  = groupByProblem(subs);
  let farmSolves = 0, totalRated = 0;
  let recentFarm = 0, recentTotal = 0;
  const threeMonthsAgo = Date.now() / 1000 - 90 * 86400;

  for (const [, problemSubs] of grouped) {
    const ac = problemSubs.find((s) => s.verdict === "OK");
    if (!ac?.problem.rating) continue;
    totalRated++;
    const userRating = ratingAtTime(ac.creationTimeSeconds);
    const isComfort  = ac.problem.rating < userRating - 200;
    if (isComfort) farmSolves++;
    if (ac.creationTimeSeconds >= threeMonthsAgo) {
      recentTotal++;
      if (isComfort) recentFarm++;
    }
  }

  const pct       = totalRated  > 0 ? Math.round((farmSolves  / totalRated)  * 100) : 0;
  const recentPct = recentTotal > 0 ? Math.round((recentFarm  / recentTotal) * 100) : 0;

  let verdict = "Your difficulty targeting looks healthy";
  if (recentPct >= 60) verdict = "You're farming easy problems — over half your recent solves are far below your rating";
  else if (pct >= 50)  verdict = "Historically heavy comfort-zone grinding — recent months look a bit better";

  return { comfortZonePct: pct, recentComfortZonePct: recentPct, totalFarmSolves: farmSolves, verdict };
}

// ── 14. Time to First Hard Solve ──────────────────────────────────────────────
function buildTimeToFirstHard(subs: CFSubmission[]): TimeToFirstHard {
  const grouped  = groupByProblem(subs);
  const firstACs: { rating: number; ts: number }[] = [];

  for (const [, problemSubs] of grouped) {
    const ac = problemSubs.find((s) => s.verdict === "OK");
    if (ac?.problem.rating) firstACs.push({ rating: ac.problem.rating, ts: ac.creationTimeSeconds });
  }
  firstACs.sort((a, b) => a.ts - b.ts);

  const startTs = firstACs[0]?.ts ?? 0;
  const THRESHOLDS = [800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400];

  const milestones = THRESHOLDS.map((t) => {
    const first = firstACs.find((a) => a.rating >= t);
    return {
      rating:        t,
      label:         `${t}`,
      date:          first ? format(toDate(first.ts), "MMM d, yyyy") : null,
      daysFromStart: first ? Math.round((first.ts - startTs) / 86400) : null,
      achieved:      !!first,
    };
  });

  const achieved       = milestones.filter((m) => m.achieved && m.daysFromStart !== null);
  const avgDays        = achieved.length >= 2
    ? avg(achieved.slice(1).map((m, i) => (m.daysFromStart ?? 0) - (achieved[i].daysFromStart ?? 0)))
    : 0;

  const speed: TimeToFirstHard["progressionSpeed"] =
    avgDays <= 60 ? "fast" : avgDays <= 180 ? "average" : "slow";

  return { milestones, avgDaysBetweenMilestones: Math.round(avgDays), progressionSpeed: speed };
}

// ── 17. Rating Gain Efficiency Curve ──────────────────────────────────────────
function buildRatingGainEfficiency(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): RatingGainEfficiency {
  const monthSolves = new Map<string, number>();
  for (const s of subs) {
    if (s.verdict !== "OK") continue;
    const mo = format(toDate(s.creationTimeSeconds), "yyyy-MM");
    monthSolves.set(mo, (monthSolves.get(mo) ?? 0) + 1);
  }
  const monthRating = new Map<string, number>();
  for (const c of ratingChanges) {
    const mo = format(toDate(c.ratingUpdateTimeSeconds), "yyyy-MM");
    monthRating.set(mo, (monthRating.get(mo) ?? 0) + (c.newRating - c.oldRating));
  }

  const allMonths = Array.from(new Set([...monthSolves.keys(), ...monthRating.keys()])).sort();
  const points = allMonths
    .filter((mo) => (monthSolves.get(mo) ?? 0) > 0)
    .map((mo) => {
      const solves     = monthSolves.get(mo) ?? 0;
      const ratingGain = monthRating.get(mo) ?? 0;
      return { month: mo, solves, ratingGain, efficiency: solves > 0 ? ratingGain / solves : 0 };
    });

  if (!points.length) {
    return { points: [], peakMonth: "", worstMonth: "", overallEfficiency: 0, trend: "stable" };
  }

  const effs         = points.map((p) => p.efficiency);
  const peakIdx      = effs.indexOf(Math.max(...effs));
  const worstIdx     = effs.indexOf(Math.min(...effs));
  const overall      = avg(effs);
  const recentHalf   = points.slice(Math.floor(points.length / 2));
  const earlyHalf    = points.slice(0, Math.floor(points.length / 2));
  const recentEff    = avg(recentHalf.map((p) => p.efficiency));
  const earlyEff     = avg(earlyHalf.map((p) => p.efficiency));
  const trend: "improving" | "declining" | "stable" =
    recentEff > earlyEff + 0.5 ? "improving" : recentEff < earlyEff - 0.5 ? "declining" : "stable";

  return {
    points,
    peakMonth:          points[peakIdx].month,
    worstMonth:         points[worstIdx].month,
    overallEfficiency:  parseFloat(overall.toFixed(2)),
    trend,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 5: Weak Points
// ════════════════════════════════════════════════════════════════════════════

// ── 6. Dead Zone Rating Band ──────────────────────────────────────────────────
function buildDeadZone(subs: CFSubmission[]): DeadZoneAnalysis {
  const bandData = new Map<string, { attempts: number; solved: number; def: (typeof BANDS_200)[0] }>();
  for (const b of BANDS_200) bandData.set(b.band, { attempts: 0, solved: 0, def: b });

  const grouped = groupByProblem(subs);
  for (const [, problemSubs] of grouped) {
    const rating = problemSubs[0].problem.rating;
    if (!rating) continue;
    const band = BANDS_200.find((b) => rating >= b.min && rating <= b.max);
    if (!band) continue;
    const entry = bandData.get(band.band)!;
    entry.attempts += problemSubs.length;
    if (problemSubs.some((s) => s.verdict === "OK")) entry.solved++;
  }

  const bands: DeadZoneBand[] = Array.from(bandData.values())
    .filter((b) => b.attempts >= 3)
    .map((b) => ({
      band:             b.def.band,
      min:              b.def.min,
      max:              b.def.max,
      attemptsPerSolve: b.solved > 0 ? parseFloat((b.attempts / b.solved).toFixed(2)) : b.attempts,
      successRate:      b.attempts > 0 ? Math.round((b.solved / (b.attempts)) * 100) : 0,
      totalAttempted:   b.attempts,
    }));

  // Dead zone = worst combo of high attempts/solve AND low success rate
  const scored = bands.map((b) => ({
    ...b,
    deadScore: b.attemptsPerSolve * (1 - b.successRate / 100),
  }));
  scored.sort((a, b) => b.deadScore - a.deadScore);

  const dead = scored[0] ?? null;
  let verdict = "No clear dead zone";
  if (dead) verdict = `Your dead zone is ${dead.band} — ${dead.attemptsPerSolve} attempts per solve with ${dead.successRate}% success rate`;

  return { bands, deadZone: dead ? { ...dead } : null, verdict };
}

// ── 11. Contest Participation Quality Score ────────────────────────────────────
function buildContestQuality(ratingChanges: CFRatingChange[]): ContestQualityScore {
  if (!ratingChanges.length) {
    return { entries: [], avgScore: 0, recentAvgScore: 0, topContest: null, trend: "stable" };
  }

  const allDeltas  = ratingChanges.map((c) => c.newRating - c.oldRating);
  const minDelta   = Math.min(...allDeltas);
  const maxDelta   = Math.max(...allDeltas) - minDelta || 1;

  const entries: ContestQualityEntry[] = ratingChanges.map((c) => {
    const delta   = c.newRating - c.oldRating;
    const normDelta = (delta - minDelta) / maxDelta * 100;
    const score   = Math.round(normDelta * 0.7 + (delta > 0 ? 30 : 0) * 0.3);
    return { contestId: c.contestId, name: c.contestName, score: Math.max(0, Math.min(100, score)), ratingGain: delta, solved: 0 };
  });

  const allScores    = entries.map((e) => e.score);
  const recentScores = entries.slice(-8).map((e) => e.score);
  const earlyScores  = entries.slice(0, Math.max(1, entries.length - 8)).map((e) => e.score);
  const recentAvg    = avg(recentScores);
  const earlyAvg     = avg(earlyScores);

  const trend: "improving" | "declining" | "stable" =
    recentAvg > earlyAvg + 5 ? "improving" : recentAvg < earlyAvg - 5 ? "declining" : "stable";

  const top = [...entries].sort((a, b) => b.score - a.score)[0] ?? null;

  return {
    entries: entries.slice(-20),
    avgScore:       Math.round(avg(allScores)),
    recentAvgScore: Math.round(recentAvg),
    topContest:     top,
    trend,
  };
}

// ── 12. False Mastery Detector ─────────────────────────────────────────────────
function buildFalseMastery(subs: CFSubmission[]): FalseMasteryResult {
  // Per tag: split solves into < 1400 (low) vs >= 1400 (high)
  type TagBucket = { lowAttempts: number[]; highAttempts: number[] };
  const tagData = new Map<string, TagBucket>();

  const grouped = groupByProblem(subs);
  for (const [, problemSubs] of grouped) {
    const acIdx  = problemSubs.findIndex((s) => s.verdict === "OK");
    if (acIdx === -1) continue;
    const rating = problemSubs[0].problem.rating ?? 0;
    for (const tag of problemSubs[0].problem.tags) {
      if (!tagData.has(tag)) tagData.set(tag, { lowAttempts: [], highAttempts: [] });
      const bucket = tagData.get(tag)!;
      if (rating < 1400) bucket.lowAttempts.push(acIdx + 1);
      else               bucket.highAttempts.push(acIdx + 1);
    }
  }

  const tags = Array.from(tagData.entries())
    .filter(([, b]) => b.lowAttempts.length >= 3 && b.highAttempts.length >= 2)
    .map(([tag, b]) => {
      const lowSucc  = Math.round((b.lowAttempts.filter((a) => a === 1).length  / b.lowAttempts.length)  * 100);
      const highSucc = Math.round((b.highAttempts.filter((a) => a === 1).length / b.highAttempts.length) * 100);
      return {
        tag,
        lowDiffSolves:   b.lowAttempts.length,
        highDiffSolves:  b.highAttempts.length,
        lowSuccessRate:  lowSucc,
        highSuccessRate: highSucc,
        gap:             lowSucc - highSucc,
      };
    })
    .filter((t) => t.gap >= 30)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 5);

  let verdict = "No significant false mastery detected";
  if (tags.length > 0) {
    verdict = `You appear to have mastered ${tags[0].tag} at low difficulty but struggle at higher levels`;
  }

  return { tags, verdict };
}

// ── 16. Multi-Attempt Trap Tags ────────────────────────────────────────────────
function buildTrapTags(subs: CFSubmission[]): MultiAttemptTrapTag[] {
  const tagData = new Map<string, { attempts: number; solved: number }>();
  const grouped = groupByProblem(subs);

  for (const [, problemSubs] of grouped) {
    const acIdx = problemSubs.findIndex((s) => s.verdict === "OK");
    for (const tag of problemSubs[0].problem.tags) {
      if (!tagData.has(tag)) tagData.set(tag, { attempts: 0, solved: 0 });
      const entry = tagData.get(tag)!;
      entry.attempts += problemSubs.length;
      if (acIdx !== -1) entry.solved++;
    }
  }

  return Array.from(tagData.entries())
    .filter(([, d]) => d.solved >= 3)
    .map(([tag, d]) => ({
      tag,
      totalAttempts: d.attempts,
      totalSolved:   d.solved,
      trapRatio:     parseFloat((d.attempts / d.solved).toFixed(2)),
    }))
    .sort((a, b) => b.trapRatio - a.trapRatio)
    .slice(0, 8);
}

// ════════════════════════════════════════════════════════════════════════════
// Public entry point
// ════════════════════════════════════════════════════════════════════════════

export function buildAdvancedAnalysis(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[],
  currentRating: number
): AdvancedAnalysis {
  return {
    // Category 1
    reattempt:        buildReattempt(subs),
    retryPersistence: buildRetryPersistence(subs),
    silentPeriod:     buildSilentPeriod(subs, ratingChanges),
    learningLag:      buildLearningLag(subs, ratingChanges),
    // Category 2
    tilt:           buildTilt(subs, ratingChanges),
    choke:          buildChokeIndex(ratingChanges),
    oneProblemAway: buildOneProblemAway(ratingChanges),
    clutch:         buildClutch(subs, ratingChanges),
    // Category 3
    speedAccuracy:   buildSpeedAccuracy(subs),
    contestMomentum: buildContestMomentum(subs),
    tagSwitching:    buildTagSwitching(subs),
    difficultyJump:  buildDifficultyJump(subs),
    // Category 4
    overtraining:        buildOvertraining(subs, ratingChanges),
    comfortZoneAbuse:    buildComfortZoneAbuse(subs, ratingChanges),
    timeToFirstHard:     buildTimeToFirstHard(subs),
    ratingGainEfficiency: buildRatingGainEfficiency(subs, ratingChanges),
    // Category 5
    deadZone:       buildDeadZone(subs),
    contestQuality: buildContestQuality(ratingChanges),
    falseMastery:   buildFalseMastery(subs),
    trapTags:       buildTrapTags(subs),
  };
}
