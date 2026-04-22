// lib/selfDiscovery.ts
// Seven deep analyses that surface patterns the user likely doesn't notice.
// All functions are pure – no side effects, no API calls.

import { format, differenceInDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import type {
  CFSubmission,
  CFRatingChange,
  SelfDiscoveryInsights,
  DifficultyBand,
  EfficiencyPoint,
  FirstAttemptByDiff,
  MomentumStreak,
} from "@/types";

// ── Shared helpers ────────────────────────────────────────────────────────────

const toDate = (s: number) => new Date(s * 1000);

type ProbKey = string;
const pKey = (s: CFSubmission): ProbKey =>
  `${s.problem.contestId ?? "gym"}-${s.problem.index}-${s.problem.name}`;

/** Group all submissions by problem key, sorted oldest-first per group */
function groupByProblem(subs: CFSubmission[]): Map<ProbKey, CFSubmission[]> {
  const sorted = [...subs].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
  const map = new Map<ProbKey, CFSubmission[]>();
  for (const s of sorted) {
    if (!map.has(pKey(s))) map.set(pKey(s), []);
    map.get(pKey(s))!.push(s);
  }
  return map;
}

/** Difficulty bands used throughout this file */
const BANDS = [
  { range: "800–1199",  min: 800,  max: 1199 },
  { range: "1200–1599", min: 1200, max: 1599 },
  { range: "1600–1999", min: 1600, max: 1999 },
  { range: "2000–2399", min: 2000, max: 2399 },
  { range: "2400+",     min: 2400, max: Infinity },
];

function getBand(rating?: number): string | null {
  if (!rating) return null;
  return BANDS.find((b) => rating >= b.min && rating <= b.max)?.range ?? null;
}

// ── 1. Difficulty Progression ─────────────────────────────────────────────────

function buildDifficultyBands(grouped: Map<ProbKey, CFSubmission[]>): DifficultyBand[] {
  const bandCounts = new Map<string, number>();
  for (const subs of grouped.values()) {
    const ac = subs.find((s) => s.verdict === "OK");
    if (!ac?.problem.rating) continue;
    const band = getBand(ac.problem.rating);
    if (band) bandCounts.set(band, (bandCounts.get(band) ?? 0) + 1);
  }

  const total = Array.from(bandCounts.values()).reduce((a, b) => a + b, 0) || 1;
  return BANDS.map((b) => ({
    ...b,
    count: bandCounts.get(b.range) ?? 0,
    pct:   Math.round(((bandCounts.get(b.range) ?? 0) / total) * 100),
  }));
}

/**
 * Detects difficulty trend by comparing median rating of problems solved in
 * the first third of activity vs the last third.
 */
function buildDifficultyTrend(
  grouped: Map<ProbKey, CFSubmission[]>
): { trend: SelfDiscoveryInsights["difficultyTrend"]; stuckRange: string | null } {
  // Collect (timestamp, rating) for each first-AC
  const points: { ts: number; rating: number }[] = [];
  for (const subs of grouped.values()) {
    const ac = subs.find((s) => s.verdict === "OK");
    if (ac?.problem.rating) points.push({ ts: ac.creationTimeSeconds, rating: ac.problem.rating });
  }
  if (points.length < 10) return { trend: "stable", stuckRange: null };

  points.sort((a, b) => a.ts - b.ts);
  const third = Math.floor(points.length / 3);
  const early  = points.slice(0, third).map((p) => p.rating);
  const recent = points.slice(-third).map((p) => p.rating);

  const median = (arr: number[]) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };

  const earlyMed  = median(early);
  const recentMed = median(recent);
  const delta     = recentMed - earlyMed;

  // "Stuck" = last third has very low spread (IQR < 200) and minimal median growth
  const recentSorted = [...recent].sort((a, b) => a - b);
  const iqr = recentSorted[Math.floor(recentSorted.length * 0.75)]
            - recentSorted[Math.floor(recentSorted.length * 0.25)];
  const stuckRange = iqr < 200 && Math.abs(delta) < 100
    ? getBand(recentMed)
    : null;

  const trend: SelfDiscoveryInsights["difficultyTrend"] =
    delta > 150  ? "progressing" :
    delta < -150 ? "regressing"  : "stable";

  return { trend, stuckRange };
}

// ── 2. Efficiency over time ───────────────────────────────────────────────────

function buildEfficiencyPoints(grouped: Map<ProbKey, CFSubmission[]>): EfficiencyPoint[] {
  // Map month → { totalAttempts, solved }
  const monthMap = new Map<string, { attempts: number; solved: number }>();

  for (const subs of grouped.values()) {
    const acIdx = subs.findIndex((s) => s.verdict === "OK");
    if (acIdx === -1) continue;
    const month = format(toDate(subs[acIdx].creationTimeSeconds), "yyyy-MM");
    if (!monthMap.has(month)) monthMap.set(month, { attempts: 0, solved: 0 });
    const entry = monthMap.get(month)!;
    entry.attempts += acIdx; // wrong subs before AC
    entry.solved++;
  }

  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { attempts, solved }]) => ({
      month,
      avgAttempts: parseFloat((attempts / solved).toFixed(2)),
      solved,
    }));
}

function calcEfficiencyTrend(
  points: EfficiencyPoint[]
): SelfDiscoveryInsights["efficiencyTrend"] {
  if (points.length < 4) return "stable";
  const recent = points.slice(-3).map((p) => p.avgAttempts);
  const early  = points.slice(0, 3).map((p) => p.avgAttempts);
  const avg    = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const delta  = avg(recent) - avg(early);
  // Lower avgAttempts = improving efficiency
  if (delta < -0.3) return "improving";
  if (delta >  0.3) return "declining";
  return "stable";
}

// ── 3. First-attempt success rate ─────────────────────────────────────────────

function buildFirstAttemptStats(grouped: Map<ProbKey, CFSubmission[]>): {
  rate: number;
  byDiff: FirstAttemptByDiff[];
} {
  let total = 0;
  let firstAC = 0;
  const bandData = new Map<string, { total: number; firstAC: number }>();

  for (const subs of grouped.values()) {
    const acIdx = subs.findIndex((s) => s.verdict === "OK");
    if (acIdx === -1) continue;
    total++;
    const isFirstAttempt = acIdx === 0;
    if (isFirstAttempt) firstAC++;

    const band = getBand(subs[acIdx].problem.rating);
    if (band) {
      if (!bandData.has(band)) bandData.set(band, { total: 0, firstAC: 0 });
      bandData.get(band)!.total++;
      if (isFirstAttempt) bandData.get(band)!.firstAC++;
    }
  }

  const rate = total > 0 ? Math.round((firstAC / total) * 100) : 0;
  const byDiff: FirstAttemptByDiff[] = BANDS.map((b) => {
    const d = bandData.get(b.range);
    return {
      range: b.range,
      rate:  d ? Math.round((d.firstAC / d.total) * 100) : 0,
      total: d?.total ?? 0,
    };
  }).filter((b) => b.total > 0);

  return { rate, byDiff };
}

// ── 4. Topic avoidance ────────────────────────────────────────────────────────

/**
 * Compares tags that appear in problems from contests the user participated in
 * vs tags the user actually solved. Tags with high contest frequency but low
 * solve rate are "avoided".
 */
function buildAvoidedTopics(
  subs: CFSubmission[],
  ratingChanges: CFRatingChange[]
): string[] {
  // Tags the user solved
  const solvedTagCounts = new Map<string, number>();
  const grouped = groupByProblem(subs);
  for (const problemSubs of grouped.values()) {
    const ac = problemSubs.find((s) => s.verdict === "OK");
    if (!ac) continue;
    for (const t of ac.problem.tags) {
      solvedTagCounts.set(t, (solvedTagCounts.get(t) ?? 0) + 1);
    }
  }

  // Tags encountered across all submissions (attempted problems)
  const encounteredTags = new Map<string, number>();
  const encounteredKeys = new Set<string>();
  for (const s of subs) {
    const k = pKey(s);
    if (encounteredKeys.has(k)) continue;
    encounteredKeys.add(k);
    for (const t of s.problem.tags) {
      encounteredTags.set(t, (encounteredTags.get(t) ?? 0) + 1);
    }
  }

  const totalSolved = Array.from(solvedTagCounts.values()).reduce((a, b) => a + b, 0) || 1;

  // Find tags that appear in ≥5% of encountered problems but in <40% of that proportion solved
  const avoided: { tag: string; ratio: number }[] = [];
  for (const [tag, encountered] of encounteredTags) {
    if (encountered < 5) continue; // not enough data
    const solved   = solvedTagCounts.get(tag) ?? 0;
    const solveRate = solved / encountered;
    // Only flag if the tag is fairly common in encountered problems (top 30%) but solve rate is low
    const encounteredPct = encountered / encounteredKeys.size;
    if (encounteredPct >= 0.03 && solveRate < 0.4) {
      avoided.push({ tag, ratio: solveRate });
    }
  }

  return avoided
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 5)
    .map((a) => a.tag);
}

// ── 5. Comeback ability ───────────────────────────────────────────────────────

function buildComebackRate(grouped: Map<ProbKey, CFSubmission[]>): {
  comebackRate: number;
  persistenceScore: number;
} {
  let failed = 0;
  let comeback = 0;

  for (const subs of grouped.values()) {
    const hasWrong = subs.some((s) => s.verdict !== "OK");
    const hasAC    = subs.some((s) => s.verdict === "OK");
    if (hasWrong) {
      failed++;
      if (hasAC) comeback++;
    }
  }

  const comebackRate = failed > 0 ? Math.round((comeback / failed) * 100) : 100;
  // persistenceScore: weight comebackRate by how many failures we have data for
  const coverage = Math.min(1, failed / 50); // saturates at 50 failed attempts
  const persistenceScore = Math.round(comebackRate * 0.7 + coverage * 30);

  return { comebackRate, persistenceScore };
}

// ── 6. Overconfidence indicator ───────────────────────────────────────────────

/**
 * Overconfidence = frequently attempting problems rated >300 above the user's
 * most-solved band, with a low success rate in those attempts.
 */
function buildOverconfidence(
  grouped: Map<ProbKey, CFSubmission[]>,
  currentRating: number
): { score: number; threshold: number } {
  // Comfort zone: median of successfully solved problems
  const ratings: number[] = [];
  for (const subs of grouped.values()) {
    const ac = subs.find((s) => s.verdict === "OK");
    if (ac?.problem.rating) ratings.push(ac.problem.rating);
  }
  if (ratings.length < 5) return { score: 0, threshold: currentRating };

  ratings.sort((a, b) => a - b);
  const comfortZone = ratings[Math.floor(ratings.length * 0.75)]; // 75th pct
  const threshold   = comfortZone + 300;

  // Count attempts on problems above threshold
  let overconfidentAttempts = 0;
  let overconfidentAC       = 0;
  for (const subs of grouped.values()) {
    const rating = subs[0].problem.rating;
    if (!rating || rating < threshold) continue;
    overconfidentAttempts++;
    if (subs.some((s) => s.verdict === "OK")) overconfidentAC++;
  }

  if (overconfidentAttempts === 0) return { score: 0, threshold };
  const failRate = 1 - overconfidentAC / overconfidentAttempts;
  const frequency = Math.min(1, overconfidentAttempts / 20);
  const score = Math.round(failRate * frequency * 100);

  return { score, threshold };
}

// ── 7. Momentum (hot / cold streaks) ─────────────────────────────────────────

function buildMomentumStreaks(subs: CFSubmission[]): {
  hotStreaks: MomentumStreak[];
  coldStreaks: MomentumStreak[];
  currentMomentum: SelfDiscoveryInsights["currentMomentum"];
  longestHotStreak: number;
} {
  // First ACs per day
  const firstACs = (() => {
    const seen = new Set<string>();
    const out: CFSubmission[] = [];
    const sorted = [...subs].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
    for (const s of sorted) {
      if (s.verdict !== "OK") continue;
      const k = pKey(s);
      if (!seen.has(k)) { seen.add(k); out.push(s); }
    }
    return out;
  })();

  if (firstACs.length < 10) {
    return { hotStreaks: [], coldStreaks: [], currentMomentum: "neutral", longestHotStreak: 0 };
  }

  // Compute a 7-day rolling solve count per day
  const dayMap = new Map<string, number>();
  for (const ac of firstACs) {
    const day = format(toDate(ac.creationTimeSeconds), "yyyy-MM-dd");
    dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
  }

  const allDays = Array.from(dayMap.keys()).sort();
  const first = new Date(allDays[0]);
  const last  = new Date();
  const dayCount = differenceInDays(last, first) + 1;

  // Build dense daily array
  const daily: { date: string; count: number }[] = [];
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    const ds = format(d, "yyyy-MM-dd");
    daily.push({ date: ds, count: dayMap.get(ds) ?? 0 });
  }

  // 7-day rolling average
  const rolling: number[] = daily.map((_, i) => {
    const window = daily.slice(Math.max(0, i - 6), i + 1);
    return window.reduce((a, b) => a + b.count, 0) / window.length;
  });

  const overallAvg = firstACs.length / dayCount;

  // Hot = rolling > 1.5× overall for ≥5 consecutive days
  // Cold = rolling < 0.3× overall for ≥5 consecutive days
  const HOT_THRESH  = overallAvg * 1.5;
  const COLD_THRESH = overallAvg * 0.3;
  const MIN_LEN = 5;

  function extractStreaks(
    type: "hot" | "cold",
    threshold: number,
    compare: (v: number, t: number) => boolean
  ): MomentumStreak[] {
    const result: MomentumStreak[] = [];
    let start = -1;

    for (let i = 0; i < rolling.length; i++) {
      if (compare(rolling[i], threshold)) {
        if (start === -1) start = i;
      } else {
        if (start !== -1 && i - start >= MIN_LEN) {
          const slice = daily.slice(start, i);
          const totalSolved = slice.reduce((a, b) => a + b.count, 0);
          result.push({
            type,
            startDate: slice[0].date,
            endDate:   slice[slice.length - 1].date,
            length:    slice.length,
            avgPerDay: parseFloat((totalSolved / slice.length).toFixed(2)),
          });
        }
        start = -1;
      }
    }
    return result;
  }

  const hotStreaks  = extractStreaks("hot",  HOT_THRESH,  (v, t) => v >= t);
  const coldStreaks = extractStreaks("cold", COLD_THRESH, (v, t) => v <= t);

  // Current momentum: look at rolling avg of last 7 days
  const recentRolling = rolling.slice(-7);
  const recentAvg     = recentRolling.reduce((a, b) => a + b, 0) / recentRolling.length;
  const currentMomentum: SelfDiscoveryInsights["currentMomentum"] =
    recentAvg >= HOT_THRESH  ? "hot"  :
    recentAvg <= COLD_THRESH ? "cold" : "neutral";

  const longestHotStreak = hotStreaks.reduce((m, s) => Math.max(m, s.length), 0);

  return { hotStreaks: hotStreaks.slice(-3), coldStreaks: coldStreaks.slice(-3), currentMomentum, longestHotStreak };
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildSelfDiscovery(
  submissions: CFSubmission[],
  ratingChanges: CFRatingChange[],
  currentRating: number
): SelfDiscoveryInsights {
  const grouped = groupByProblem(submissions);

  // 1. Difficulty
  const difficultyBands = buildDifficultyBands(grouped);
  const { trend: difficultyTrend, stuckRange } = buildDifficultyTrend(grouped);

  // 2. Efficiency
  const efficiencyPoints = buildEfficiencyPoints(grouped);
  const efficiencyTrend  = calcEfficiencyTrend(efficiencyPoints);
  const allAttempts      = efficiencyPoints.map((p) => p.avgAttempts);
  const avgAttemptsAllTime = allAttempts.length
    ? parseFloat((allAttempts.reduce((a, b) => a + b, 0) / allAttempts.length).toFixed(2))
    : 0;
  const recentPoints = efficiencyPoints.slice(-3);
  const avgAttemptsRecent = recentPoints.length
    ? parseFloat((recentPoints.reduce((a, b) => a + b.avgAttempts, 0) / recentPoints.length).toFixed(2))
    : avgAttemptsAllTime;

  // 3. First-attempt
  const { rate: firstAttemptRate, byDiff: firstAttemptByDiff } = buildFirstAttemptStats(grouped);

  // 4. Avoided topics
  const avoidedTopics = buildAvoidedTopics(submissions, ratingChanges);

  // 5. Comeback
  const { comebackRate, persistenceScore } = buildComebackRate(grouped);

  // 6. Overconfidence
  const { score: overconfidenceScore, threshold: overconfidenceThreshold } =
    buildOverconfidence(grouped, currentRating);

  // 7. Momentum
  const { hotStreaks, coldStreaks, currentMomentum, longestHotStreak } =
    buildMomentumStreaks(submissions);

  return {
    difficultyBands,
    difficultyTrend,
    stuckRange,
    efficiencyPoints,
    efficiencyTrend,
    avgAttemptsAllTime,
    avgAttemptsRecent,
    firstAttemptRate,
    firstAttemptByDiff,
    avoidedTopics,
    comebackRate,
    persistenceScore,
    overconfidenceScore,
    overconfidenceThreshold,
    currentMomentum,
    hotStreaks,
    coldStreaks,
    longestHotStreak,
  };
}
