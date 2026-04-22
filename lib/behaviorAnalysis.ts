// lib/behaviorAnalysis.ts
// Computes non-obvious behavioral patterns from raw submission history.
// All functions are pure and platform-agnostic.
// Times are displayed in GMT+8 (Asia/Manila / Asia/Singapore).

import { differenceInDays, format, subWeeks, startOfWeek } from "date-fns";
import type { CFSubmission, BehaviorInsights, TimeOfDayStats, TimeBucket } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const toDate = (unixSec: number) => new Date(unixSec * 1000);

/** Convert a UTC unix timestamp to the local hour in GMT+8 (0–23) */
const toGMT8Hour = (unixSec: number): number =>
  (new Date(unixSec * 1000).getUTCHours() + 8) % 24;

/** Convert a UTC unix timestamp to a YYYY-MM-DD string in GMT+8 */
const toGMT8DateStr = (unixSec: number): string => {
  // Add 8h offset then format as UTC to get GMT+8 calendar date
  const shifted = new Date((unixSec + 8 * 3600) * 1000);
  return format(shifted, "yyyy-MM-dd");
};

/** Returns only unique solved problems (first AC per problem key) */
function getFirstACs(submissions: CFSubmission[]): CFSubmission[] {
  const seen = new Set<string>();
  const result: CFSubmission[] = [];
  // Sort oldest-first so we capture the *first* AC for each problem
  const sorted = [...submissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds
  );
  for (const sub of sorted) {
    if (sub.verdict !== "OK") continue;
    const key = `${sub.problem.contestId ?? "gym"}-${sub.problem.index}-${sub.problem.name}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(sub);
    }
  }
  return result;
}

// ── Time-of-day analysis ──────────────────────────────────────────────────────

const TIME_BUCKETS: { bucket: TimeBucket; label: string; start: number; end: number }[] = [
  { bucket: "night",     label: "Night (0–6)",      start: 0,  end: 6  },
  { bucket: "morning",   label: "Morning (6–12)",   start: 6,  end: 12 },
  { bucket: "afternoon", label: "Afternoon (12–18)", start: 12, end: 18 },
  { bucket: "evening",   label: "Evening (18–24)",  start: 18, end: 24 },
];

function getTimeBucket(hour: number): TimeBucket {
  if (hour < 6)  return "night";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function buildTimeOfDay(acs: CFSubmission[]): TimeOfDayStats[] {
  // Aggregate count + rating sum per bucket
  const bucketData: Record<TimeBucket, { count: number; ratingSum: number; ratingCount: number }> = {
    night:     { count: 0, ratingSum: 0, ratingCount: 0 },
    morning:   { count: 0, ratingSum: 0, ratingCount: 0 },
    afternoon: { count: 0, ratingSum: 0, ratingCount: 0 },
    evening:   { count: 0, ratingSum: 0, ratingCount: 0 },
  };

  for (const sub of acs) {
    const hour = toGMT8Hour(sub.creationTimeSeconds); // GMT+8
    const b = getTimeBucket(hour);
    bucketData[b].count++;
    if (sub.problem.rating) {
      bucketData[b].ratingSum += sub.problem.rating;
      bucketData[b].ratingCount++;
    }
  }

  const total = acs.length || 1;

  return TIME_BUCKETS.map(({ bucket, label }) => ({
    bucket,
    label,
    count: bucketData[bucket].count,
    avgRating:
      bucketData[bucket].ratingCount > 0
        ? Math.round(bucketData[bucket].ratingSum / bucketData[bucket].ratingCount)
        : 0,
    pct: Math.round((bucketData[bucket].count / total) * 100),
  }));
}

// ── Consistency score ─────────────────────────────────────────────────────────

/**
 * Computes a 0–100 consistency score based on week-over-week solve count variance.
 * Higher = more even cadence. Uses coefficient of variation (σ/μ), inverted.
 */
function buildConsistencyScore(acs: CFSubmission[]): {
  score: number;
  label: string;
} {
  if (acs.length < 7) return { score: 0, label: "Insufficient data" };

  // Group solves by ISO week (GMT+8 calendar)
  const weekCounts = new Map<string, number>();
  for (const sub of acs) {
    const week = format(startOfWeek(new Date((sub.creationTimeSeconds + 8 * 3600) * 1000)), "yyyy-'W'II");
    weekCounts.set(week, (weekCounts.get(week) ?? 0) + 1);
  }

  const counts = Array.from(weekCounts.values());
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  if (mean === 0) return { score: 0, label: "Insufficient data" };

  const variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length;
  const stddev = Math.sqrt(variance);
  const cv = stddev / mean; // coefficient of variation (0 = perfectly even)

  // Map cv → score: cv=0 → 100, cv≥2 → 0
  const score = Math.max(0, Math.round(100 - cv * 50));

  const label =
    score >= 75 ? "Very Consistent" :
    score >= 50 ? "Moderate"        :
    score >= 25 ? "Irregular"       : "Sporadic";

  return { score, label };
}

// ── Burnout detection ─────────────────────────────────────────────────────────

/**
 * Finds "burnout events": a streak of ≥5 active days immediately followed
 * by a gap of ≥4 inactive days. Returns the count of such events.
 */
function detectBurnoutEvents(acs: CFSubmission[]): number {
  if (acs.length === 0) return 0;

  // Build sorted set of active days (in GMT+8)
  const activeDays = Array.from(
    new Set(acs.map((s) => toGMT8DateStr(s.creationTimeSeconds)))
  ).sort();

  let burnoutCount = 0;
  let streakLength = 1;

  for (let i = 1; i < activeDays.length; i++) {
    const prev = new Date(activeDays[i - 1]);
    const curr = new Date(activeDays[i]);
    const gap = differenceInDays(curr, prev);

    if (gap === 1) {
      streakLength++;
    } else {
      // Streak ended — check for burnout signature
      if (streakLength >= 5 && gap >= 4) {
        burnoutCount++;
      }
      streakLength = 1;
    }
  }

  return burnoutCount;
}

// ── Current activity phase ────────────────────────────────────────────────────

function detectCurrentPhase(acs: CFSubmission[]): {
  phase: string;
  recentWeeklyAvg: number;
  allTimeWeeklyAvg: number;
} {
  if (acs.length === 0) {
    return { phase: "Inactive", recentWeeklyAvg: 0, allTimeWeeklyAvg: 0 };
  }

  const now = new Date();
  const cutoff8w = subWeeks(now, 8);
  const cutoff4w = subWeeks(now, 4);

  const recentACs  = acs.filter((s) => toDate(s.creationTimeSeconds) >= cutoff4w);
  const recentACs8 = acs.filter((s) => toDate(s.creationTimeSeconds) >= cutoff8w);

  const recentWeeklyAvg  = parseFloat((recentACs.length  / 4).toFixed(1));
  const allTimeWeeklyAvg = (() => {
    const first = acs[0]?.creationTimeSeconds;
    if (!first) return 0;
    const weeks = Math.max(1, differenceInDays(now, toDate(first)) / 7);
    return parseFloat((acs.length / weeks).toFixed(1));
  })();

  // Compare recent 4w to prior 4w within the 8w window
  const priorACs = recentACs8.filter((s) => toDate(s.creationTimeSeconds) < cutoff4w);
  const ratio = priorACs.length === 0 ? 1 : recentACs.length / priorACs.length;

  const phase =
    recentACs.length === 0         ? "Inactive"      :
    recentWeeklyAvg < 1            ? "Very Low"      :
    ratio >= 1.25                  ? "Ramping Up"    :
    ratio <= 0.6                   ? "Cooling Down"  : "Active";

  return { phase, recentWeeklyAvg, allTimeWeeklyAvg };
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildBehaviorInsights(
  submissions: CFSubmission[]
): BehaviorInsights {
  const acs = getFirstACs(submissions);

  const timeOfDay  = buildTimeOfDay(acs);
  const consistency = buildConsistencyScore(acs);
  const burnoutEvents = detectBurnoutEvents(acs);
  const { phase, recentWeeklyAvg, allTimeWeeklyAvg } = detectCurrentPhase(acs);

  // Best time bucket = highest average problem rating solved there
  const bestTimeBucket = [...timeOfDay]
    .filter((b) => b.count >= 3) // need enough data to be meaningful
    .sort((a, b) => b.avgRating - a.avgRating)[0]?.bucket ?? "evening";

  return {
    timeOfDay,
    bestTimeBucket,
    consistencyScore: consistency.score,
    consistencyLabel: consistency.label,
    burnoutEvents,
    currentPhase: phase,
    recentWeeklyAvg,
    allTimeWeeklyAvg,
  };
}
