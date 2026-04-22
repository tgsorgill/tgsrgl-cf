// lib/focusRoadmap.ts
// Generates a personalised algorithmic study roadmap based on:
//   - the user's current rating band
//   - their weakest tags (from struggle analysis)
//   - topics they actively avoid
//   - what they have already mastered
//
// All recommendations are for algorithmic competitive programming only.
// No machine-learning / AI topics included.

import type {
  CFSubmission,
  CFRatingChange,
  TagCount,
  StruggleInsights,
  SelfDiscoveryInsights,
  FocusRoadmap,
  FocusItem,
} from "@/types";

// ── Algorithmic topic catalogue ────────────────────────────────────────────────
// Each entry maps a CF tag to the rating band where mastering it matters most,
// plus a prerequisite list and a minimum "solved" threshold before it's considered
// consolidated.

interface TopicDef {
  cfTag: string;
  label: string;
  band: { min: number; max: number };
  minSolvedToConsolidate: number;
}

const TOPIC_CATALOGUE: TopicDef[] = [
  // ── 800–1199 (foundations) ──
  { cfTag: "implementation",           label: "Implementation",           band: { min: 800,  max: 1199 }, minSolvedToConsolidate: 30 },
  { cfTag: "math",                     label: "Basic Math",               band: { min: 800,  max: 1199 }, minSolvedToConsolidate: 20 },
  { cfTag: "brute force",              label: "Brute Force",              band: { min: 800,  max: 1199 }, minSolvedToConsolidate: 15 },
  { cfTag: "sortings",                 label: "Sorting",                  band: { min: 800,  max: 1199 }, minSolvedToConsolidate: 10 },
  { cfTag: "strings",                  label: "Basic Strings",            band: { min: 800,  max: 1199 }, minSolvedToConsolidate: 10 },

  // ── 1200–1599 (core algorithms) ──
  { cfTag: "greedy",                   label: "Greedy",                   band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 20 },
  { cfTag: "constructive algorithms",  label: "Constructive Algorithms",  band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 15 },
  { cfTag: "number theory",            label: "Number Theory",            band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 12 },
  { cfTag: "binary search",            label: "Binary Search",            band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 12 },
  { cfTag: "two pointers",             label: "Two Pointers",             band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 10 },
  { cfTag: "data structures",          label: "Basic Data Structures",    band: { min: 1200, max: 1599 }, minSolvedToConsolidate: 10 },

  // ── 1600–1999 (intermediate) ──
  { cfTag: "dp",                       label: "Dynamic Programming",      band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 25 },
  { cfTag: "graphs",                   label: "Graph Traversal",          band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 20 },
  { cfTag: "dfs and similar",          label: "DFS / Recursion",          band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 15 },
  { cfTag: "trees",                    label: "Trees",                    band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 15 },
  { cfTag: "shortest paths",           label: "Shortest Paths",           band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 12 },
  { cfTag: "prefix sums",              label: "Prefix Sums",              band: { min: 1600, max: 1999 }, minSolvedToConsolidate: 10 },

  // ── 2000–2399 (advanced) ──
  { cfTag: "combinatorics",            label: "Combinatorics",            band: { min: 2000, max: 2399 }, minSolvedToConsolidate: 15 },
  { cfTag: "divide and conquer",       label: "Divide & Conquer",         band: { min: 2000, max: 2399 }, minSolvedToConsolidate: 10 },
  { cfTag: "segment tree",             label: "Segment Tree",             band: { min: 2000, max: 2399 }, minSolvedToConsolidate: 12 },
  { cfTag: "bitmasks",                 label: "Bitmask DP",               band: { min: 2000, max: 2399 }, minSolvedToConsolidate: 10 },
  { cfTag: "hashing",                  label: "Hashing",                  band: { min: 2000, max: 2399 }, minSolvedToConsolidate: 8  },

  // ── 2400+ (expert) ──
  { cfTag: "flows",                    label: "Network Flows",            band: { min: 2400, max: 9999 }, minSolvedToConsolidate: 8  },
  { cfTag: "string suffix structures", label: "Suffix Structures",        band: { min: 2400, max: 9999 }, minSolvedToConsolidate: 6  },
  { cfTag: "geometry",                 label: "Computational Geometry",   band: { min: 2400, max: 9999 }, minSolvedToConsolidate: 8  },
  { cfTag: "2-sat",                    label: "2-SAT",                    band: { min: 2400, max: 9999 }, minSolvedToConsolidate: 5  },
];

// ── Band helpers ──────────────────────────────────────────────────────────────

function ratingToBandLabel(rating: number): string {
  if (rating < 1200) return "800–1199";
  if (rating < 1600) return "1200–1599";
  if (rating < 2000) return "1600–1999";
  if (rating < 2400) return "2000–2399";
  return "2400+";
}

function nextBandLabel(current: string): string {
  const map: Record<string, string> = {
    "800–1199":  "1200–1599",
    "1200–1599": "1600–1999",
    "1600–1999": "2000–2399",
    "2000–2399": "2400+",
    "2400+":     "Grandmaster Territory",
  };
  return map[current] ?? "Next Level";
}

// Rating midpoint of each band (used to filter relevant topics)
function bandRange(label: string): { min: number; max: number } {
  const map: Record<string, { min: number; max: number }> = {
    "800–1199":  { min: 800,  max: 1199 },
    "1200–1599": { min: 1200, max: 1599 },
    "1600–1999": { min: 1600, max: 1999 },
    "2000–2399": { min: 2000, max: 2399 },
    "2400+":     { min: 2400, max: 9999 },
  };
  return map[label] ?? { min: 800, max: 1199 };
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildFocusRoadmap(
  tagCounts: TagCount[],
  struggle: StruggleInsights | undefined,
  selfDiscovery: SelfDiscoveryInsights | undefined,
  currentRating: number
): FocusRoadmap {
  const currentBand = ratingToBandLabel(currentRating);
  const nextBand    = nextBandLabel(currentBand);
  const range       = bandRange(currentBand);
  const nextRange   = bandRange(nextBand);

  // Build lookup: cfTag → solved count
  const tagSolvedMap = new Map<string, number>(
    tagCounts.map((t) => [t.tag, t.count])
  );

  // Weak tags from struggle analysis
  const weakTags = new Set(struggle?.weaknessTags.map((t) => t.cfTag ?? t.tag) ?? []);

  // Avoided topics from self-discovery
  const avoidedSet = new Set(selfDiscovery?.avoidedTopics ?? []);

  // ── Determine focus topics for current band ──────────────────────────────
  // Current band: topics not yet consolidated (< minSolvedToConsolidate)
  // Next band:    topics the user will need soon (preview 2–3)
  const focusItems: FocusItem[] = [];

  // Pass 1: Current band — under-consolidated or weak tags
  for (const topic of TOPIC_CATALOGUE) {
    if (topic.band.min > range.max || topic.band.max < range.min) continue;

    const solved = tagSolvedMap.get(topic.cfTag) ?? 0;
    const isWeak    = weakTags.has(topic.cfTag);
    const isAvoided = avoidedSet.has(topic.cfTag);
    const gap       = Math.max(0, topic.minSolvedToConsolidate - solved);

    if (solved >= topic.minSolvedToConsolidate && !isWeak) continue; // already consolidated

    let priority: FocusItem["priority"] = "medium";
    let why = `You've solved ${solved} ${topic.label} problems — aim for ${topic.minSolvedToConsolidate} to consolidate.`;

    if (isAvoided) {
      priority = "critical";
      why = `You actively avoid this topic. It is essential at ${currentBand} — you cannot skip it.`;
    } else if (isWeak) {
      priority = "critical";
      why = `You struggle heavily with ${topic.label} when you do attempt it. Direct focused practice is needed.`;
    } else if (gap > topic.minSolvedToConsolidate * 0.6) {
      priority = "high";
      why = `Only ${solved} solved — significantly below the ${topic.minSolvedToConsolidate} target for this band.`;
    }

    focusItems.push({
      topic: topic.label,
      cfTag: topic.cfTag,
      why,
      targetRating: `${topic.band.min}–${topic.band.max === 9999 ? "+" : topic.band.max}`,
      priority,
      solvedByUser: solved,
      suggestedCount: Math.max(5, gap),
    });
  }

  // Pass 2: Preview 2 topics from next band (so user can start preparing)
  let previewCount = 0;
  for (const topic of TOPIC_CATALOGUE) {
    if (previewCount >= 2) break;
    if (topic.band.min < nextRange.min || topic.band.min > nextRange.max) continue;

    const solved = tagSolvedMap.get(topic.cfTag) ?? 0;
    if (solved >= 5) continue; // already started

    focusItems.push({
      topic: `[Preview] ${topic.label}`,
      cfTag: topic.cfTag,
      why: `You'll need this at ${nextBand}. Starting early gives you a significant advantage.`,
      targetRating: `${topic.band.min}–${topic.band.max === 9999 ? "+" : topic.band.max}`,
      priority: "medium",
      solvedByUser: solved,
      suggestedCount: 5,
    });
    previewCount++;
  }

  // Sort: critical → high → medium
  const priorityOrder = { critical: 0, high: 1, medium: 2 };
  focusItems.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  // Consolidated topics (user can keep practicing but not urgent)
  const consolidate = TOPIC_CATALOGUE
    .filter((t) => {
      if (t.band.min > range.max || t.band.max < range.min) return false;
      const solved = tagSolvedMap.get(t.cfTag) ?? 0;
      return solved >= t.minSolvedToConsolidate;
    })
    .map((t) => t.label);

  // Rough estimate of problems needed: sum of gaps for critical+high items
  const estimatedGap = focusItems
    .filter((f) => f.priority !== "medium")
    .reduce((s, f) => s + f.suggestedCount, 0);

  return {
    currentBand,
    nextBand,
    focusItems: focusItems.slice(0, 10), // cap at 10 so it stays readable
    consolidate,
    estimatedGap,
  };
}
