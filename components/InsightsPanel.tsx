"use client";
// components/InsightsPanel.tsx
// Grid of textual insights derived from the processed submission/rating data.

import type { Insights } from "@/types";

interface InsightRowProps {
  label: string;
  value: string | number;
  note?: string;
  highlight?: boolean;
}

function InsightRow({ label, value, note, highlight }: InsightRowProps) {
  return (
    <div className="insight-row">
      <span className="insight-label">{label}</span>
      <span className={`insight-value ${highlight ? "insight-highlight" : ""}`}>
        {value}
      </span>
      {note && <span className="insight-note">{note}</span>}
    </div>
  );
}

interface Props {
  insights: Insights;
}

export default function InsightsPanel({ insights }: Props) {
  const {
    totalSolved,
    mostSolvedTag,
    leastSolvedTag,
    avgPerDay,
    avgPerWeek,
    contestsParticipated,
    bestRatingGain,
    worstRatingLoss,
    longestStreak,
    activeLanguage,
  } = insights;

  return (
    <div className="insights-grid">
      <InsightRow
        label="Total Unique Solved"
        value={totalSolved}
        note="distinct problems with AC"
        highlight
      />
      <InsightRow
        label="Most Practiced Tag"
        value={mostSolvedTag.tag}
        note={`${mostSolvedTag.count} problems`}
        highlight
      />
      <InsightRow
        label="Least Practiced Tag"
        value={leastSolvedTag.tag}
        note={`${leastSolvedTag.count} problems`}
      />
      <InsightRow
        label="Avg Problems / Day"
        value={avgPerDay}
      />
      <InsightRow
        label="Avg Problems / Week"
        value={avgPerWeek}
        highlight
      />
      <InsightRow
        label="Contests Participated"
        value={contestsParticipated}
      />
      <InsightRow
        label="Best Single-Contest Gain"
        value={`+${bestRatingGain}`}
        highlight
      />
      <InsightRow
        label="Worst Single-Contest Loss"
        value={worstRatingLoss}
        note="rating points"
      />
      <InsightRow
        label="Longest Daily Streak"
        value={`${longestStreak} days`}
        note="consecutive days with AC"
        highlight
      />
      <InsightRow
        label="Primary Language"
        value={activeLanguage}
      />
    </div>
  );
}
