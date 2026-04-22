// ── Codeforces API raw types ──────────────────────────────────────────────────

export interface CFUser {
  handle: string;
  rating: number;
  maxRating: number;
  rank: string;
  maxRank: string;
  titlePhoto: string;
  avatar: string;
  contribution: number;
  friendOfCount: number;
  registrationTimeSeconds: number;
}

export interface CFRatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

export interface CFProblem {
  contestId?: number;
  problemsetName?: string;
  index: string;
  name: string;
  type: string;
  rating?: number;
  tags: string[];
}

export interface CFSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  relativeTimeSeconds?: number;
  problem: CFProblem;
  author: { members: { handle: string }[] };
  programmingLanguage: string;
  verdict: string;
  testset: string;
  passedTestCount: number;
  timeConsumedMillis: number;
  memoryConsumedBytes: number;
}

// ── Processed / aggregated types ─────────────────────────────────────────────

export interface TagCount {
  tag: string;
  count: number;
}

export interface SolvedOverTime {
  date: string;       // ISO date string "YYYY-MM-DD"
  unixMs: number;     // unix milliseconds — used for proportional time axis
  cumulative: number;
}

export interface RatingPoint {
  date: string;
  unixMs: number;     // unix milliseconds — used for proportional time axis
  rating: number;
  contestName: string;
  rank: number;
}

export interface Insights {
  totalSolved: number;
  uniqueProblems: number;
  mostSolvedTag: TagCount;
  leastSolvedTag: TagCount;
  avgPerDay: number;
  avgPerWeek: number;
  contestsParticipated: number;
  bestRatingGain: number;
  worstRatingLoss: number;
  longestStreak: number;    // days in a row with at least one AC
  activeLanguage: string;   // most used programming language
}

// ── Behavior Analysis ─────────────────────────────────────────────────────────

export type TimeBucket = "night" | "morning" | "afternoon" | "evening";

export interface TimeOfDayStats {
  bucket: TimeBucket;
  label: string;           // human-readable "Morning (6–12)"
  count: number;           // AC submissions in this window
  avgRating: number;       // avg problem rating solved in this window
  pct: number;             // percentage of all ACs
}

export interface BehaviorInsights {
  timeOfDay: TimeOfDayStats[];      // 4 buckets
  bestTimeBucket: TimeBucket;       // bucket with highest avg difficulty solved
  consistencyScore: number;         // 0–100, higher = more even output
  consistencyLabel: string;         // "Very Consistent" | "Moderate" | "Irregular"
  burnoutEvents: number;            // streaks ≥5 days followed by ≥3-day gap
  currentPhase: string;             // "Active" | "Cooling Down" | "Inactive"
  recentWeeklyAvg: number;          // avg solves/week over last 8 weeks
  allTimeWeeklyAvg: number;
}

// ── Struggle / Failure Intelligence ──────────────────────────────────────────

export interface StruggleProblem {
  name: string;
  contestId?: number;
  index: string;
  tags: string[];
  rating?: number;
  attemptsBeforeAC: number;   // wrong subs before first AC
  struggleScore: number;      // weighted score (attempts × difficulty factor)
}

export interface TagStruggle {
  tag: string;
  totalProblems: number;      // problems with this tag that were eventually solved
  avgAttempts: number;        // avg pre-AC submission count
  struggleScore: number;      // avg struggle score across problems
}

export interface StruggleInsights {
  weaknessTags: TagStruggle[];         // top 3 tags with highest struggle score
  highEffortProblems: StruggleProblem[]; // top 5 hardest-earned solves
  easiestTag: TagStruggle;             // lowest avg attempts
  overallStruggleRate: number;         // % of solved problems that needed >1 attempt
}

// ── Contest Tracker ───────────────────────────────────────────────────────────

export interface ContestEntry {
  contestId: number;
  contestName: string;
  date: string;               // formatted GMT+8 display string
  startTimeSeconds: number;   // raw unix timestamp (for calendar day-key computation)
  rank: number;
  oldRating: number;
  newRating: number;
  ratingChange: number;       // newRating - oldRating
  trend: "improving" | "declining" | "stable"; // vs rolling average
}

export interface UpcomingContest {
  id: number;
  name: string;
  type: string;               // "CF" | "IOI" | "ICPC"
  phase: string;              // "BEFORE" | "CODING" | "FINISHED"
  durationSeconds: number;
  startTimeSeconds: number;
  startDate: string;          // formatted
}

/** All past Codeforces rounds (regardless of whether the user participated) */
export interface PastContest {
  id: number;
  name: string;
  type: string;
  durationSeconds: number;
  startTimeSeconds: number;
  date: string;               // formatted GMT+8
}

// ── Self-Discovery Insights ───────────────────────────────────────────────────

export interface DifficultyBand {
  range: string;       // e.g. "800–1200"
  min: number;
  max: number;
  count: number;
  pct: number;
}

export interface EfficiencyPoint {
  month: string;       // "YYYY-MM"
  avgAttempts: number; // avg pre-AC attempts that month
  solved: number;      // problems solved that month
}

export interface FirstAttemptByDiff {
  range: string;
  rate: number;        // 0–100 %
  total: number;
}

export interface MomentumStreak {
  type: "hot" | "cold";
  startDate: string;
  endDate: string;
  length: number;      // days
  avgPerDay: number;
}

export interface SelfDiscoveryInsights {
  // 1. Difficulty progression
  difficultyBands: DifficultyBand[];
  difficultyTrend: "progressing" | "stable" | "regressing";
  stuckRange: string | null;

  // 2. Efficiency over time
  efficiencyPoints: EfficiencyPoint[];   // monthly series
  efficiencyTrend: "improving" | "declining" | "stable";
  avgAttemptsAllTime: number;
  avgAttemptsRecent: number;             // last 3 months

  // 3. First-attempt success rate
  firstAttemptRate: number;             // 0–100
  firstAttemptByDiff: FirstAttemptByDiff[];

  // 4. Topic avoidance (tags seen in user's contests but rarely solved)
  avoidedTopics: string[];

  // 5. Comeback ability
  comebackRate: number;                 // % of failed-then-solved
  persistenceScore: number;            // 0–100

  // 6. Overconfidence
  overconfidenceScore: number;         // 0–100
  overconfidenceThreshold: number;     // rating ceiling user exceeds too often

  // 7. Momentum streaks
  currentMomentum: "hot" | "cold" | "neutral";
  hotStreaks: MomentumStreak[];
  coldStreaks: MomentumStreak[];
  longestHotStreak: number;
}

// ── Focus Roadmap ─────────────────────────────────────────────────────────────

export interface FocusItem {
  topic: string;           // human label e.g. "Binary Search"
  cfTag: string;           // exact CF tag e.g. "binary search"
  why: string;             // one-line reason this is recommended now
  targetRating: string;    // e.g. "1200–1400"
  priority: "critical" | "high" | "medium";
  solvedByUser: number;    // how many the user already solved with this tag
  suggestedCount: number;  // how many more to aim for
}

export interface FocusRoadmap {
  currentBand: string;         // e.g. "1200–1599"
  nextBand: string;            // e.g. "1600–1999"
  focusItems: FocusItem[];     // ordered by priority
  consolidate: string[];       // strong tags to keep practicing
  estimatedGap: number;        // approx problems needed to reach next band
}

// ── Harsh Truths ──────────────────────────────────────────────────────────────

export interface TruthItem {
  type: "positive" | "negative";
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
}

export interface HarshTruths {
  positives: TruthItem[];
  negatives: TruthItem[];
  overallVerdict: string;   // one blunt sentence
}

// ── Insight Summary ───────────────────────────────────────────────────────────

export interface InsightSummaryData {
  sentences: string[];   // 2–4 generated sentences
}

// ── Platform-agnostic wrapper (for future AtCoder / DMOJ support) ─────────────

export type Platform = "codeforces" | "atcoder" | "dmoj";

export interface PlatformData {
  platform: Platform;
  handle: string;
  user: CFUser;
  ratingHistory: RatingPoint[];
  solvedOverTime: SolvedOverTime[];
  tagCounts: TagCount[];
  insights: Insights;
  // Extended analysis (optional so existing code stays valid)
  behaviorInsights?: BehaviorInsights;
  struggleInsights?: StruggleInsights;
  selfDiscovery?: SelfDiscoveryInsights;
  insightSummary?: InsightSummaryData;
  focusRoadmap?: FocusRoadmap;
  advancedAnalysis?: AdvancedAnalysis;
  harshTruths?: HarshTruths;
}

export interface DashboardData {
  platforms: PlatformData[];
  fetchedAt: number; // unix timestamp
}

// ── Advanced Analysis (20 deep analyses) ─────────────────────────────────────

// ── Category 1: Learning & Retention ─────────────────────────────────────────

export interface ReattemptBehavior {
  reattemptRate: number;
  avgGapDays: number;
  secondAttemptSuccessRate: number;
  topReattempted: { name: string; tags: string[]; gapDays: number; succeeded: boolean }[];
}

export interface RetryPersistenceCurve {
  histogram: { attempts: number; count: number }[];
  dropOffPoint: number;
  medianAttempts: number;
  maxAttempts: number;
}

export interface SilentPeriodImpact {
  periods: { gapDays: number; beforeDelta: number; afterDelta: number; date: string }[];
  avgAfterGapDelta: number;
  longestGapDays: number;
  verdict: string;
}

export interface LearningLag {
  estimatedLagWeeks: number;
  chart: { week: string; solves: number; futureRatingGain: number }[];
  verdict: string;
}

// ── Category 2: Mental Game ───────────────────────────────────────────────────

export interface TiltEvent {
  contestId: number;
  contestName: string;
  solvesBeforeWA: number;
  solvesAfterWA: number;
  dropPct: number;
  ratingDelta: number;
}

export interface TiltAnalysis {
  events: TiltEvent[];
  tiltRate: number;
  avgDropAfterFirstWA: number;
  score: number;
}

export interface ChokeIndex {
  pressureContests: { contestId: number; name: string; ratingAtTime: number; delta: number }[];
  normalAvgDelta: number;
  pressureAvgDelta: number;
  chokeScore: number;
  verdict: string;
}

export interface OneProblemAway {
  count: number;
  examples: { contestId: number; name: string; actualDelta: number; rank: number }[];
  estimatedMissedRating: number;
}

export interface ClutchSolve {
  problemName: string;
  contestId: number;
  contestName: string;
  relativeTimePct: number;
  ratingGain: number;
}

export interface ClutchAnalysis {
  solves: ClutchSolve[];
  clutchRate: number;
  biggest: ClutchSolve | null;
}

// ── Category 3: Speed & Execution ────────────────────────────────────────────

export type SpeedQuadrant = "Fast & Accurate" | "Fast & Sloppy" | "Slow & Accurate" | "Slow & Struggling";

export interface SpeedAccuracyProfile {
  quadrant: SpeedQuadrant;
  avgTimeToSolveMin: number;
  avgAttemptsPerSolve: number;
  fastThresholdMin: number;
  quadrantCounts: { label: SpeedQuadrant; count: number }[];
}

export interface ContestMomentumStat { phase: "early" | "mid" | "late"; label: string; count: number; pct: number; }
export interface ContestMomentumAnalysis {
  distribution: ContestMomentumStat[];
  bias: "early" | "late" | "balanced";
  verdict: string;
}

export interface TagSwitchingCost {
  sameTagAvgAttempts: number;
  diffTagAvgAttempts: number;
  switchCost: number;
  worstTransitions: { from: string; to: string; avgAttempts: number }[];
  verdict: string;
}

export interface DifficultyJumpAnalysis {
  avgJumpSize: number;
  jumpVariance: number;
  histogram: { range: string; count: number }[];
  pattern: "gradual" | "erratic" | "big-jumps";
  verdict: string;
}

// ── Category 4: Progress & Efficiency ────────────────────────────────────────

export interface OvertainingAnalysis {
  periods: { weekStart: string; solvesPerWeek: number; ratingGain: number; efficient: boolean }[];
  overtainedWeeks: number;
  verdict: string;
}

export interface ComfortZoneAbuse {
  comfortZonePct: number;
  recentComfortZonePct: number;
  totalFarmSolves: number;
  verdict: string;
}

export interface DifficultyMilestone {
  rating: number;
  label: string;
  date: string | null;
  daysFromStart: number | null;
  achieved: boolean;
}

export interface TimeToFirstHard {
  milestones: DifficultyMilestone[];
  avgDaysBetweenMilestones: number;
  progressionSpeed: "fast" | "average" | "slow";
}

export interface RatingGainEfficiencyPoint {
  month: string;
  solves: number;
  ratingGain: number;
  efficiency: number;
}

export interface RatingGainEfficiency {
  points: RatingGainEfficiencyPoint[];
  peakMonth: string;
  worstMonth: string;
  overallEfficiency: number;
  trend: "improving" | "declining" | "stable";
}

// ── Category 5: Weak Points ───────────────────────────────────────────────────

export interface DeadZoneBand {
  band: string; min: number; max: number;
  attemptsPerSolve: number; successRate: number; totalAttempted: number;
}

export interface DeadZoneAnalysis {
  bands: DeadZoneBand[];
  deadZone: DeadZoneBand | null;
  verdict: string;
}

export interface ContestQualityEntry {
  contestId: number; name: string; score: number; ratingGain: number; solved: number;
}

export interface ContestQualityScore {
  entries: ContestQualityEntry[];
  avgScore: number;
  recentAvgScore: number;
  topContest: ContestQualityEntry | null;
  trend: "improving" | "declining" | "stable";
}

export interface FalseMasteryTag {
  tag: string;
  lowDiffSolves: number; highDiffSolves: number;
  lowSuccessRate: number; highSuccessRate: number;
  gap: number;
}

export interface FalseMasteryResult {
  tags: FalseMasteryTag[];
  verdict: string;
}

export interface MultiAttemptTrapTag {
  tag: string; totalAttempts: number; totalSolved: number; trapRatio: number;
}

// ── Container ─────────────────────────────────────────────────────────────────

export interface AdvancedAnalysis {
  // Category 1: Learning & Retention
  reattempt:        ReattemptBehavior;
  retryPersistence: RetryPersistenceCurve;
  silentPeriod:     SilentPeriodImpact;
  learningLag:      LearningLag;
  // Category 2: Mental Game
  tilt:           TiltAnalysis;
  choke:          ChokeIndex;
  oneProblemAway: OneProblemAway;
  clutch:         ClutchAnalysis;
  // Category 3: Speed & Execution
  speedAccuracy:    SpeedAccuracyProfile;
  contestMomentum:  ContestMomentumAnalysis;
  tagSwitching:     TagSwitchingCost;
  difficultyJump:   DifficultyJumpAnalysis;
  // Category 4: Progress & Efficiency
  overtraining:        OvertainingAnalysis;
  comfortZoneAbuse:    ComfortZoneAbuse;
  timeToFirstHard:     TimeToFirstHard;
  ratingGainEfficiency: RatingGainEfficiency;
  // Category 5: Weak Points
  deadZone:       DeadZoneAnalysis;
  contestQuality: ContestQualityScore;
  falseMastery:   FalseMasteryResult;
  trapTags:       MultiAttemptTrapTag[];
}
