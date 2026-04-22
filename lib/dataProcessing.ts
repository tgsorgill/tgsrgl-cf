// lib/dataProcessing.ts
// Pure functions that transform raw Codeforces API data into chart/insight-ready
// structures. No side effects, no API calls – easy to unit-test and reuse for
// other platforms (AtCoder, DMOJ) with adapted input types.

import { format, differenceInDays, eachDayOfInterval } from "date-fns";
import type {
  CFRatingChange,
  CFSubmission,
  RatingPoint,
  SolvedOverTime,
  TagCount,
  Insights,
} from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const toDate = (unixSec: number) => new Date(unixSec * 1000);

/** Keep only AC submissions; deduplicate by problem key */
function getUniqueSolved(submissions: CFSubmission[]): CFSubmission[] {
  const seen = new Set<string>();
  const result: CFSubmission[] = [];

  for (const sub of submissions) {
    if (sub.verdict !== "OK") continue;
    const key = `${sub.problem.contestId ?? "gym"}-${sub.problem.index}-${sub.problem.name}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(sub);
    }
  }

  // Oldest first so cumulative sums work chronologically
  return result.sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds
  );
}

// ── Rating history ────────────────────────────────────────────────────────────

/** Convert raw CF rating changes to chart-friendly points */
export function buildRatingHistory(changes: CFRatingChange[]): RatingPoint[] {
  return changes.map((c) => ({
    date: format(toDate(c.ratingUpdateTimeSeconds), "yyyy-MM-dd"),
    unixMs: c.ratingUpdateTimeSeconds * 1000,
    rating: c.newRating,
    contestName: c.contestName,
    rank: c.rank,
  }));
}

// ── Solved over time ──────────────────────────────────────────────────────────

/**
 * Cumulative solved-problem count, one data-point per calendar day that had
 * at least one new acceptance (sparse – not every day).
 */
export function buildSolvedOverTime(
  submissions: CFSubmission[]
): SolvedOverTime[] {
  const solved = getUniqueSolved(submissions);
  if (solved.length === 0) return [];

  // Group AC count + earliest timestamp by day
  const byDay = new Map<string, { count: number; unixMs: number }>();
  for (const sub of solved) {
    const day = format(toDate(sub.creationTimeSeconds), "yyyy-MM-dd");
    if (!byDay.has(day)) {
      byDay.set(day, { count: 0, unixMs: sub.creationTimeSeconds * 1000 });
    }
    byDay.get(day)!.count++;
  }

  // Build cumulative series ordered chronologically
  let cumulative = 0;
  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { count, unixMs }]) => {
      cumulative += count;
      return { date, unixMs, cumulative };
    });
}

// ── Tag distribution ──────────────────────────────────────────────────────────

/** Count unique solved problems per tag, sorted descending */
export function buildTagCounts(submissions: CFSubmission[]): TagCount[] {
  const solved = getUniqueSolved(submissions);
  const counts = new Map<string, number>();

  for (const sub of solved) {
    for (const tag of sub.problem.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);
}

// ── Streak calculation ────────────────────────────────────────────────────────

/** Longest consecutive-day streak with at least one AC */
function calcLongestStreak(submissions: CFSubmission[]): number {
  const solved = getUniqueSolved(submissions);
  if (solved.length === 0) return 0;

  const activeDays = new Set(
    solved.map((s) => format(toDate(s.creationTimeSeconds), "yyyy-MM-dd"))
  );

  const days = Array.from(activeDays).sort();
  let longest = 1;
  let current = 1;

  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1]);
    const curr = new Date(days[i]);
    if (differenceInDays(curr, prev) === 1) {
      current++;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }

  return longest;
}

// ── Most-used language ────────────────────────────────────────────────────────

function mostUsedLanguage(submissions: CFSubmission[]): string {
  const counts = new Map<string, number>();
  for (const sub of submissions) {
    counts.set(
      sub.programmingLanguage,
      (counts.get(sub.programmingLanguage) ?? 0) + 1
    );
  }
  let best = "N/A";
  let max = 0;
  for (const [lang, cnt] of counts) {
    if (cnt > max) { max = cnt; best = lang; }
  }
  return best;
}

// ── Insights ──────────────────────────────────────────────────────────────────

/** Derive all summary insights from raw submission + rating data */
export function buildInsights(
  submissions: CFSubmission[],
  ratingChanges: CFRatingChange[]
): Insights {
  const solved = getUniqueSolved(submissions);
  const tagCounts = buildTagCounts(submissions);

  // Time span in days (first AC → today)
  const firstAC = solved[0]?.creationTimeSeconds;
  const daySpan = firstAC
    ? Math.max(1, differenceInDays(new Date(), toDate(firstAC)))
    : 1;

  // Best / worst single-contest rating change
  let bestGain = 0;
  let worstLoss = 0;
  for (const c of ratingChanges) {
    const delta = c.newRating - c.oldRating;
    if (delta > bestGain) bestGain = delta;
    if (delta < worstLoss) worstLoss = delta;
  }

  return {
    totalSolved: solved.length,
    uniqueProblems: solved.length,
    mostSolvedTag: tagCounts[0] ?? { tag: "N/A", count: 0 },
    leastSolvedTag: tagCounts[tagCounts.length - 1] ?? { tag: "N/A", count: 0 },
    avgPerDay: parseFloat((solved.length / daySpan).toFixed(2)),
    avgPerWeek: parseFloat(((solved.length / daySpan) * 7).toFixed(2)),
    contestsParticipated: ratingChanges.length,
    bestRatingGain: bestGain,
    worstRatingLoss: worstLoss,
    longestStreak: calcLongestStreak(submissions),
    activeLanguage: mostUsedLanguage(submissions),
  };
}
