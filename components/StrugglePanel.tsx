"use client";
// components/StrugglePanel.tsx
// Shows weakness tags and the hardest-earned solves.

import type { StruggleInsights } from "@/types";

// ── Struggle score → color gradient ──────────────────────────────────────────
function scoreColor(score: number): string {
  if (score >= 4) return "#f87171";  // high struggle – red
  if (score >= 2) return "#fbbf24";  // medium – amber
  return "#4ade80";                  // low – green
}

// ── Weakness Tag Card ─────────────────────────────────────────────────────────
function WeaknessCard({
  tag,
  avgAttempts,
  totalProblems,
  struggleScore,
  rank,
}: {
  tag: string;
  avgAttempts: number;
  totalProblems: number;
  struggleScore: number;
  rank: number;
}) {
  const labels = ["Primary Weakness", "Secondary Weakness", "Watch Out For"];
  const color  = scoreColor(struggleScore);

  return (
    <div className="weakness-card" style={{ borderColor: color + "44" }}>
      <div className="weakness-rank" style={{ color }}>{labels[rank] ?? `#${rank + 1}`}</div>
      <div className="weakness-tag" style={{ color }}>{tag}</div>
      <div className="weakness-stats">
        <span>{avgAttempts} avg attempts</span>
        <span>·</span>
        <span>{totalProblems} solved</span>
      </div>
      {/* Mini difficulty bar */}
      <div className="struggle-bar-track">
        <div
          className="struggle-bar-fill"
          style={{
            width: `${Math.min(100, struggleScore * 15)}%`,
            background: color,
          }}
        />
      </div>
    </div>
  );
}

// ── High-effort problem row ───────────────────────────────────────────────────
function EffortRow({
  name, attemptsBeforeAC, rating, tags, contestId,
}: {
  name: string;
  attemptsBeforeAC: number;
  rating?: number;
  tags: string[];
  contestId?: number;
}) {
  const url = contestId
    ? `https://codeforces.com/contest/${contestId}/problem/A`
    : null;

  return (
    <div className="effort-row">
      <div className="effort-name">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer">{name}</a>
        ) : name}
      </div>
      <div className="effort-meta">
        {rating && <span className="effort-rating">{rating}</span>}
        <span className="effort-tags">{tags.slice(0, 2).join(", ")}</span>
      </div>
      <div className="effort-attempts">
        <span
          className="effort-badge"
          style={{ color: scoreColor(attemptsBeforeAC / 2) }}
        >
          {attemptsBeforeAC + 1} attempt{attemptsBeforeAC !== 0 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
interface Props {
  insights: StruggleInsights;
}

export default function StrugglePanel({ insights }: Props) {
  const {
    weaknessTags, highEffortProblems,
    easiestTag, overallStruggleRate,
  } = insights;

  return (
    <div className="struggle-wrapper">

      {/* ── Summary sentence ── */}
      <div className="struggle-summary">
        {weaknessTags.length > 0 && easiestTag.tag !== "N/A" ? (
          <>
            You excel at{" "}
            <strong style={{ color: "var(--accent)" }}>{easiestTag.tag}</strong>
            {weaknessTags.length > 0 && (
              <>
                , but consistently struggle with{" "}
                <strong style={{ color: "var(--danger)" }}>
                  {weaknessTags.map((t) => t.tag).join(", ")}
                </strong>
              </>
            )}
            .{" "}
            <span style={{ color: "var(--muted)" }}>
              {overallStruggleRate}% of solves required more than one attempt.
            </span>
          </>
        ) : (
          <span style={{ color: "var(--muted)" }}>
            Insufficient data to compute struggle patterns yet.
          </span>
        )}
      </div>

      <div className="struggle-columns">

        {/* ── Weakness map ── */}
        <div>
          <div className="struggle-section-title">Weakness Map</div>
          {weaknessTags.length > 0 ? (
            <div className="weakness-list">
              {weaknessTags.map((t, i) => (
                <WeaknessCard key={t.tag} rank={i} {...t} />
              ))}
            </div>
          ) : (
            <p className="struggle-empty">
              No clear weaknesses detected (need ≥3 problems per tag).
            </p>
          )}
        </div>

        {/* ── High effort solves ── */}
        <div>
          <div className="struggle-section-title">High-Effort Solves</div>
          {highEffortProblems.length > 0 ? (
            <div className="effort-list">
              {highEffortProblems.map((p) => (
                <EffortRow key={`${p.contestId}-${p.index}`} {...p} />
              ))}
            </div>
          ) : (
            <p className="struggle-empty">
              No multi-attempt solves found — clean record!
            </p>
          )}
        </div>

      </div>
    </div>
  );
}
