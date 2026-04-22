"use client";
// components/BehaviorPanel.tsx
// Renders the four behavioral insight blocks from BehaviorInsights.

import type { BehaviorInsights, TimeBucket } from "@/types";

// ── Sub-components ────────────────────────────────────────────────────────────

/** Horizontal bar showing relative activity in each time slot */
function TimeOfDayBar({ data }: { data: BehaviorInsights["timeOfDay"] }) {
  const BUCKET_COLORS: Record<TimeBucket, string> = {
    night:     "#818cf8",
    morning:   "#fbbf24",
    afternoon: "#4ade80",
    evening:   "#f472b6",
  };

  return (
    <div className="tod-chart">
      {data.map((b) => (
        <div key={b.bucket} className="tod-row">
          <span className="tod-label">{b.label}</span>
          <div className="tod-bar-track">
            <div
              className="tod-bar-fill"
              style={{
                width: `${b.pct}%`,
                background: BUCKET_COLORS[b.bucket],
              }}
            />
          </div>
          <span className="tod-meta">
            {b.count} solved
            {b.avgRating > 0 ? ` · avg ${b.avgRating}` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Circular/arc-style score display */
function ScoreBadge({ score, label }: { score: number; label: string }) {
  const color =
    score >= 75 ? "var(--accent)"  :
    score >= 50 ? "var(--accent2)" :
    score >= 25 ? "#fbbf24"        : "var(--danger)";

  return (
    <div className="score-badge">
      <span className="score-number" style={{ color }}>{score}</span>
      <span className="score-label">{label}</span>
    </div>
  );
}

// ── Phase pill colour ─────────────────────────────────────────────────────────
function phaseColor(phase: string): string {
  if (phase === "Ramping Up" || phase === "Active") return "var(--accent)";
  if (phase === "Cooling Down")                     return "#fbbf24";
  return "var(--muted)";
}

// ── Main ──────────────────────────────────────────────────────────────────────
interface Props {
  insights: BehaviorInsights;
}

export default function BehaviorPanel({ insights }: Props) {
  const {
    timeOfDay, bestTimeBucket,
    consistencyScore, consistencyLabel,
    burnoutEvents, currentPhase,
    recentWeeklyAvg, allTimeWeeklyAvg,
  } = insights;

  const bestBucketData = timeOfDay.find((b) => b.bucket === bestTimeBucket);

  return (
    <div className="behavior-grid">

      {/* ── Time of day ── */}
      <div className="behavior-card behavior-card-wide">
        <div className="behavior-card-title">Activity by Time of Day</div>
        <TimeOfDayBar data={timeOfDay} />
        {bestBucketData && (
          <div className="behavior-insight-note">
            ★ Peak performance window:{" "}
            <strong style={{ color: "var(--accent)" }}>
              {bestBucketData.label}
            </strong>{" "}
            — highest avg problem rating solved ({bestBucketData.avgRating || "N/A"})
          </div>
        )}
      </div>

      {/* ── Consistency ── */}
      <div className="behavior-card">
        <div className="behavior-card-title">Consistency Score</div>
        <ScoreBadge score={consistencyScore} label={consistencyLabel} />
        <p className="behavior-desc">
          Measures how evenly problems are solved week-over-week.
          Low variance = high score.
        </p>
      </div>

      {/* ── Burnout ── */}
      <div className="behavior-card">
        <div className="behavior-card-title">Burnout Events</div>
        <div className="behavior-metric">
          <span
            className="behavior-big-num"
            style={{ color: burnoutEvents > 2 ? "var(--danger)" : "var(--accent)" }}
          >
            {burnoutEvents}
          </span>
          <span className="behavior-big-label">detected</span>
        </div>
        <p className="behavior-desc">
          High-activity streaks (≥5 days) followed by a sudden drop-off of ≥4 days.
        </p>
      </div>

      {/* ── Activity phase ── */}
      <div className="behavior-card">
        <div className="behavior-card-title">Current Activity Phase</div>
        <div className="behavior-metric">
          <span
            className="behavior-phase"
            style={{ color: phaseColor(currentPhase) }}
          >
            {currentPhase}
          </span>
        </div>
        <div className="behavior-sub-stats">
          <div>
            <span className="behavior-stat-label">Recent 4w avg</span>
            <span className="behavior-stat-val">{recentWeeklyAvg}/wk</span>
          </div>
          <div>
            <span className="behavior-stat-label">All-time avg</span>
            <span className="behavior-stat-val">{allTimeWeeklyAvg}/wk</span>
          </div>
        </div>
      </div>

    </div>
  );
}
