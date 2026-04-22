// lib/insightSummary.ts
// Generates 2–4 natural-language sentences summarising the user's key patterns.
// Fully deterministic – no API calls. Uses the already-computed insight objects.

import type {
  Insights,
  BehaviorInsights,
  StruggleInsights,
  SelfDiscoveryInsights,
  InsightSummaryData,
  TimeBucket,
} from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const TIME_LABELS: Record<TimeBucket, string> = {
  night:     "at night",
  morning:   "in the morning",
  afternoon: "in the afternoon",
  evening:   "in the evening",
};

// ── Sentence builders (each returns a string or null if data is insufficient) ─

function strengthsSentence(
  insights: Insights,
  struggle: StruggleInsights | undefined
): string | null {
  const best  = insights.mostSolvedTag?.tag;
  const worst = struggle?.weaknessTags[0]?.tag;
  if (!best) return null;
  if (worst && worst !== best) {
    return `You are strongest in ${best} and struggle most with ${worst}.`;
  }
  return `Your most-practiced topic is ${best}, with ${insights.mostSolvedTag.count} problems solved.`;
}

function behaviorSentence(behavior: BehaviorInsights | undefined): string | null {
  if (!behavior) return null;
  const time  = TIME_LABELS[behavior.bestTimeBucket];
  const cons  = behavior.consistencyLabel.toLowerCase();
  return `You perform best ${time} and have ${cons} activity throughout the week.`;
}

function efficiencySentence(self: SelfDiscoveryInsights | undefined): string | null {
  if (!self) return null;
  const parts: string[] = [];

  if (self.efficiencyTrend === "improving") {
    parts.push("Your solving efficiency is improving over time");
  } else if (self.efficiencyTrend === "declining") {
    parts.push("Your solving efficiency has declined recently");
  }

  if (self.difficultyTrend === "progressing") {
    parts.push(parts.length ? "and you are consistently tackling harder problems" : "You are consistently progressing to harder problems");
  } else if (self.stuckRange) {
    const stuck = `you appear stuck in the ${self.stuckRange} difficulty range`;
    parts.push(parts.length ? `but ${stuck}` : cap(stuck));
  }

  return parts.length ? parts.join(" ") + "." : null;
}

function avoidanceSentence(self: SelfDiscoveryInsights | undefined): string | null {
  if (!self || self.avoidedTopics.length === 0) return null;
  const topics = self.avoidedTopics.slice(0, 2).join(" and ");
  return `You tend to avoid problems tagged with ${topics} — consider targeting those next.`;
}

function momentumSentence(self: SelfDiscoveryInsights | undefined): string | null {
  if (!self) return null;
  if (self.currentMomentum === "hot") {
    return `You are currently on a hot streak — keep the momentum going.`;
  }
  if (self.currentMomentum === "cold") {
    return "Your recent activity is below your usual pace — a short focused session could help restart momentum.";
  }
  if (self.longestHotStreak >= 14) {
    return `Your longest hot streak was ${self.longestHotStreak} days — you're capable of sustained high-output periods.`;
  }
  return null;
}

function overconfidenceSentence(self: SelfDiscoveryInsights | undefined): string | null {
  if (!self || self.overconfidenceScore < 40) return null;
  return `You frequently attempt problems above your comfort zone (${self.overconfidenceThreshold}+) with a high failure rate — consider consolidating before reaching higher.`;
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildInsightSummary(
  insights: Insights,
  behavior: BehaviorInsights | undefined,
  struggle: StruggleInsights | undefined,
  self: SelfDiscoveryInsights | undefined
): InsightSummaryData {
  // Build candidate sentences; filter out nulls; take first 4
  const candidates = [
    strengthsSentence(insights, struggle),
    behaviorSentence(behavior),
    efficiencySentence(self),
    avoidanceSentence(self),
    momentumSentence(self),
    overconfidenceSentence(self),
  ];

  const sentences = candidates.filter((s): s is string => s !== null).slice(0, 4);

  if (sentences.length === 0) {
    sentences.push("Solve more problems to unlock personalised insights.");
  }

  return { sentences };
}
