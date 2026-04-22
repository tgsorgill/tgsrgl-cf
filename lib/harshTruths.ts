// lib/harshTruths.ts
// Generates a brutally honest list of what the user is doing right and wrong.
// No softening. No filler. Derived entirely from computed insight data.

import type {
  Insights,
  BehaviorInsights,
  StruggleInsights,
  SelfDiscoveryInsights,
  FocusRoadmap,
  HarshTruths,
  TruthItem,
} from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function pos(
  severity: TruthItem["severity"],
  title: string,
  detail: string
): TruthItem {
  return { type: "positive", severity, title, detail };
}

function neg(
  severity: TruthItem["severity"],
  title: string,
  detail: string
): TruthItem {
  return { type: "negative", severity, title, detail };
}

// ── Positive evaluators ───────────────────────────────────────────────────────

function evalPositives(
  insights: Insights,
  behavior: BehaviorInsights | undefined,
  struggle: StruggleInsights | undefined,
  self: SelfDiscoveryInsights | undefined,
  roadmap: FocusRoadmap | undefined
): TruthItem[] {
  const items: TruthItem[] = [];

  // Volume
  if (insights.totalSolved >= 300) {
    items.push(pos("info", "High problem volume",
      `${insights.totalSolved} unique problems solved. Volume alone won't win contests, but you have built a real foundation.`));
  } else if (insights.totalSolved >= 100) {
    items.push(pos("info", "Decent volume for your stage",
      `${insights.totalSolved} problems solved — enough to have seen most fundamental patterns.`));
  }

  // Streak
  if (insights.longestStreak >= 14) {
    items.push(pos("info", "Proven ability to grind",
      `Your longest streak was ${insights.longestStreak} consecutive days. You have demonstrated discipline when you commit.`));
  }

  // Comeback ability
  if (struggle && struggle.overallStruggleRate < 30) {
    items.push(pos("info", "Clean first-attempt rate",
      `Only ${struggle.overallStruggleRate}% of your solves required more than one attempt — you read problems carefully before submitting.`));
  }

  if (self && self.comebackRate >= 75) {
    items.push(pos("info", "Strong persistence",
      `You eventually solve ${self.comebackRate}% of problems you initially fail. You don't give up easily.`));
  }

  // Difficulty progression
  if (self && self.difficultyTrend === "progressing") {
    items.push(pos("info", "Difficulty is increasing over time",
      `Your median problem difficulty has moved upward over your history. You are not farming easy problems.`));
  }

  // Efficiency improvement
  if (self && self.efficiencyTrend === "improving") {
    items.push(pos("info", "Getting more efficient",
      `Your average attempts-before-AC has decreased recently. You are debugging faster and thinking more clearly before submitting.`));
  }

  // Consolidated topics
  if (roadmap && roadmap.consolidate.length >= 3) {
    items.push(pos("info", `${roadmap.consolidate.length} topics consolidated`,
      `You have solid coverage of: ${roadmap.consolidate.slice(0, 4).join(", ")}. These are real strengths.`));
  }

  // Contests participated
  if (insights.contestsParticipated >= 20) {
    items.push(pos("info", "Contest-hardened",
      `${insights.contestsParticipated} rated contests. Contest experience is irreplaceable — you have it.`));
  }

  return items;
}

// ── Negative evaluators ───────────────────────────────────────────────────────

function evalNegatives(
  insights: Insights,
  behavior: BehaviorInsights | undefined,
  struggle: StruggleInsights | undefined,
  self: SelfDiscoveryInsights | undefined,
  roadmap: FocusRoadmap | undefined
): TruthItem[] {
  const items: TruthItem[] = [];

  // Low volume
  if (insights.totalSolved < 50) {
    items.push(neg("critical", "Problem count is too low",
      `${insights.totalSolved} problems is not enough to have internalised any pattern reliably. There is no shortcut here — solve more.`));
  }

  // Inconsistency
  if (behavior && behavior.consistencyScore < 35) {
    items.push(neg("critical", "Severely inconsistent practice",
      `Consistency score: ${behavior.consistencyScore}/100. You solve in bursts then disappear. Inconsistent practice does not build lasting skill — it builds forgetting.`));
  } else if (behavior && behavior.consistencyScore < 55) {
    items.push(neg("warning", "Irregular practice schedule",
      `Consistency score: ${behavior.consistencyScore}/100. Your output varies wildly week-to-week. Daily, smaller sessions beat occasional marathons.`));
  }

  // Burnout
  if (behavior && behavior.burnoutEvents >= 3) {
    items.push(neg("warning", "Repeated burnout cycles",
      `${behavior.burnoutEvents} burnout events detected — intense streaks followed by complete stops. You are not pacing yourself.`));
  }

  // Stuck difficulty
  if (self && self.stuckRange) {
    items.push(neg("critical", `Stuck at ${self.stuckRange}`,
      `Your recent solves are concentrated in ${self.stuckRange} with no upward movement. You are drilling comfort zone problems instead of pushing difficulty.`));
  }

  // Avoided topics
  if (self && self.avoidedTopics.length >= 2) {
    items.push(neg("critical", "Topic avoidance is holding you back",
      `You consistently skip: ${self.avoidedTopics.slice(0, 3).join(", ")}. These tags appear in contests you participate in but you rarely solve them. This is a deliberate blind spot — and it costs you.`));
  }

  // Overconfidence
  if (self && self.overconfidenceScore >= 50) {
    items.push(neg("warning", "Overconfidence is wasting your time",
      `Overconfidence score: ${self.overconfidenceScore}/100. You repeatedly attempt problems rated above your comfort zone (${self.overconfidenceThreshold}+) and fail. Fix your foundation before reaching higher.`));
  }

  // Weakness tags
  if (struggle && struggle.weaknessTags.length > 0) {
    const top = struggle.weaknessTags[0];
    items.push(neg("warning", `${top.tag} is a persistent weakness`,
      `Average ${top.avgAttempts} attempts before AC on ${top.tag} problems. This is not a coincidence — you do not understand this topic deeply enough to execute cleanly under pressure.`));
  }

  // Cold momentum
  if (self && self.currentMomentum === "cold") {
    items.push(neg("warning", "Currently in a cold streak",
      `Your recent solve rate is well below your historical average. The longer this continues, the harder it is to restart. Do something today.`));
  }

  // High struggle rate
  if (struggle && struggle.overallStruggleRate >= 60) {
    items.push(neg("warning", "Too many problems require multiple attempts",
      `${struggle.overallStruggleRate}% of your solves needed more than one submission. You are not fully understanding the problems before coding. Read more carefully, trace examples by hand.`));
  }

  // Declining efficiency
  if (self && self.efficiencyTrend === "declining") {
    items.push(neg("warning", "Solving efficiency is declining",
      `Your average attempts-before-AC has worsened in recent months. You may be rushing submissions or solving above your actual understanding level.`));
  }

  // Low contest frequency
  if (insights.contestsParticipated < 5 && insights.totalSolved > 50) {
    items.push(neg("warning", "Not competing enough",
      `${insights.contestsParticipated} contests for ${insights.totalSolved} problems solved. Practice problems in isolation won't prepare you for contest pressure. Compete every week.`));
  }

  // Low avg / week
  if (insights.avgPerWeek < 3 && insights.totalSolved > 20) {
    items.push(neg("info", "Practice volume is below minimum",
      `${insights.avgPerWeek} problems/week on average. Meaningful improvement requires at least 5–7 problems per week consistently. You're not there yet.`));
  }

  return items;
}

// ── Overall verdict ───────────────────────────────────────────────────────────

function buildVerdict(
  positives: TruthItem[],
  negatives: TruthItem[],
  insights: Insights,
  self: SelfDiscoveryInsights | undefined
): string {
  const criticalCount = negatives.filter((n) => n.severity === "critical").length;

  if (criticalCount >= 3) {
    return `You have ${criticalCount} critical issues blocking progress. Fix consistency and topic coverage first — everything else is secondary.`;
  }
  if (criticalCount >= 1) {
    return `You have one or two critical gaps. Address them directly and your rating trajectory will improve.`;
  }
  if (negatives.length > positives.length) {
    return `More work to do than accomplished. That's fine — knowing where the gaps are is the first step. Now act on it.`;
  }
  if (positives.length >= 4 && negatives.length <= 2) {
    return `Solid fundamentals in place. Focus on eliminating the remaining weaknesses to break into the next tier.`;
  }
  return `Making progress. Stay consistent, address your avoided topics, and keep competing.`;
}

// ── Public entry point ────────────────────────────────────────────────────────

export function buildHarshTruths(
  insights: Insights,
  behavior: BehaviorInsights | undefined,
  struggle: StruggleInsights | undefined,
  self: SelfDiscoveryInsights | undefined,
  roadmap: FocusRoadmap | undefined
): HarshTruths {
  const positives = evalPositives(insights, behavior, struggle, self, roadmap);
  const negatives = evalNegatives(insights, behavior, struggle, self, roadmap);
  const overallVerdict = buildVerdict(positives, negatives, insights, self);

  return { positives, negatives, overallVerdict };
}
