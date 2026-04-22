// lib/struggleAnalysis.ts
// Analyses incorrect submissions to surface hidden weaknesses and hard-earned solves.
// Only looks at problems the user *eventually* solved (to avoid noise from abandoned problems).

import type {
  CFSubmission,
  StruggleInsights,
  StruggleProblem,
  TagStruggle,
} from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

type ProblemKey = string; // `${contestId}-${index}-${name}`

function problemKey(sub: CFSubmission): ProblemKey {
  return `${sub.problem.contestId ?? "gym"}-${sub.problem.index}-${sub.problem.name}`;
}

/** Map each solved problem key → all its submissions, oldest-first */
function groupByProblem(
  submissions: CFSubmission[]
): Map<ProblemKey, CFSubmission[]> {
  const sorted = [...submissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds
  );

  const map = new Map<ProblemKey, CFSubmission[]>();
  for (const sub of sorted) {
    const key = problemKey(sub);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(sub);
  }
  return map;
}

/**
 * Difficulty factor: normalised problem rating → multiplier.
 * 800→0.8, 1200→1.2, 2000→2.0, unrated→1.0
 */
function difficultyFactor(rating?: number): number {
  return rating ? rating / 1000 : 1.0;
}

// ── Core computation ──────────────────────────────────────────────────────────

/** Build a StruggleProblem for each problem the user eventually solved */
function buildStruggleProblems(
  grouped: Map<ProblemKey, CFSubmission[]>
): StruggleProblem[] {
  const results: StruggleProblem[] = [];

  for (const subs of grouped.values()) {
    // Find index of first AC
    const firstACIdx = subs.findIndex((s) => s.verdict === "OK");
    if (firstACIdx === -1) continue; // never solved → skip

    const attemptsBeforeAC = firstACIdx; // subs before the AC
    const problem = subs[0].problem;
    const score = attemptsBeforeAC * difficultyFactor(problem.rating);

    results.push({
      name: problem.name,
      contestId: problem.contestId,
      index: problem.index,
      tags: problem.tags,
      rating: problem.rating,
      attemptsBeforeAC,
      struggleScore: parseFloat(score.toFixed(2)),
    });
  }

  return results;
}

/** Aggregate struggle scores by tag; only include tags with ≥3 attempted problems */
function buildTagStruggle(problems: StruggleProblem[]): TagStruggle[] {
  const tagMap = new Map<
    string,
    { total: number; attemptSum: number; scoreSum: number }
  >();

  for (const p of problems) {
    for (const tag of p.tags) {
      if (!tagMap.has(tag)) tagMap.set(tag, { total: 0, attemptSum: 0, scoreSum: 0 });
      const entry = tagMap.get(tag)!;
      entry.total++;
      entry.attemptSum += p.attemptsBeforeAC;
      entry.scoreSum   += p.struggleScore;
    }
  }

  return Array.from(tagMap.entries())
    .filter(([, v]) => v.total >= 3) // require at least 3 solved problems per tag
    .map(([tag, v]) => ({
      tag,
      totalProblems: v.total,
      avgAttempts:   parseFloat((v.attemptSum / v.total).toFixed(2)),
      struggleScore: parseFloat((v.scoreSum   / v.total).toFixed(2)),
    }))
    .sort((a, b) => b.struggleScore - a.struggleScore);
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildStruggleInsights(
  submissions: CFSubmission[]
): StruggleInsights {
  const grouped  = groupByProblem(submissions);
  const problems = buildStruggleProblems(grouped);
  const tagStats = buildTagStruggle(problems);

  // High-effort problems: top 5 by attemptsBeforeAC (only those with ≥2 attempts)
  const highEffortProblems = [...problems]
    .filter((p) => p.attemptsBeforeAC >= 2)
    .sort((a, b) => b.struggleScore - a.struggleScore)
    .slice(0, 5);

  // Weakness: top 3 tags by struggle score
  const weaknessTags = tagStats.slice(0, 3);

  // Easiest: bottom of sorted tag list (still ≥3 problems)
  const easiestTag = tagStats.at(-1) ?? {
    tag: "N/A",
    totalProblems: 0,
    avgAttempts: 0,
    struggleScore: 0,
  };

  // % of solved problems that needed more than 1 attempt
  const multiAttempt = problems.filter((p) => p.attemptsBeforeAC >= 1).length;
  const overallStruggleRate =
    problems.length > 0
      ? Math.round((multiAttempt / problems.length) * 100)
      : 0;

  return {
    weaknessTags,
    highEffortProblems,
    easiestTag,
    overallStruggleRate,
  };
}
