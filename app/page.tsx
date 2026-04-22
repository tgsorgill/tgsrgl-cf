"use client";
// app/page.tsx
// Main dashboard. Fetches from /api/codeforces on mount, then renders
// all stat cards, charts, and insights. Designed to be extended with
// additional platforms by adding more PlatformData entries.

import { useEffect, useState } from "react";
import type { PlatformData } from "@/types";
import Nav from "@/components/Nav";
import StatCard from "@/components/StatCard";
import RatingChart from "@/components/RatingChart";
import SolvedOverTimeChart from "@/components/SolvedOverTimeChart";
import TagDistributionChart from "@/components/TagDistributionChart";
import InsightsPanel from "@/components/InsightsPanel";
import InsightSummary from "@/components/InsightSummary";

// ── Rank-to-colour helper (mirrors CF site colours) ──────────────────────────
function rankColor(rank: string): string {
  const r = rank.toLowerCase();
  if (r.includes("legendary")) return "#ff0000";
  if (r.includes("international grandmaster")) return "#ff0000";
  if (r.includes("grandmaster")) return "#ff3333";
  if (r.includes("master")) return "#ffbb55";
  if (r.includes("candidate master")) return "#ff88ff";
  if (r.includes("expert")) return "#aaaaff";
  if (r.includes("specialist")) return "#77ddbb";
  if (r.includes("pupil")) return "#77ff77";
  return "#808080";
}

// ── Loading skeleton ──────────────────────────────────────────────────────────
function Loading() {
  return (
    <div className="loading-screen">
      <div className="spinner" />
      <span className="loading-text">Fetching Codeforces data…</span>
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────
function Panel({
  title,
  sub,
  children,
  fullWidth = false,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div className="panel" style={fullWidth ? { gridColumn: "1 / -1" } : {}}>
      <div className="panel-header">
        <span className="panel-title">{title}</span>
        {sub && <span className="panel-sub">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [data, setData] = useState<PlatformData | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/codeforces")
      .then((r) => r.json())
      .then((json) => {
        if (!json.ok) throw new Error(json.error ?? "API error");
        setData(json.data as PlatformData);
        setFetchedAt(json.fetchedAt);
      })
      .catch((e) => setError(String(e.message)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;

  if (error) {
    return (
      <div className="page-wrapper">
        <div className="error-box">
          <strong>Failed to load dashboard</strong>
          <br />
          {error}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { user, ratingHistory, solvedOverTime, tagCounts, insights } = data;
  const lastRating = ratingHistory.at(-1);
  const delta =
    ratingHistory.length >= 2
      ? ratingHistory.at(-1)!.rating - ratingHistory.at(-2)!.rating
      : undefined;

  const fetchedDate = fetchedAt ? new Date(fetchedAt).toLocaleString() : "";

  return (
    <>
      <Nav />
      <div className="page-wrapper">

      {/* ── Header ── */}
      <header className="header">
        <div className="header-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={user.titlePhoto}
            alt={user.handle}
            className="avatar"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div>
            <div className="handle">{user.handle}</div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.35rem", flexWrap: "wrap" }}>
              <span className="platform-badge">
                <span className="platform-dot" />
                Codeforces
              </span>
              <span
                className="rank-badge"
                style={{ color: rankColor(user.rank), borderColor: rankColor(user.rank) + "44" }}
              >
                {user.rank}
              </span>
            </div>
          </div>
        </div>
        <span className="fetched-time">updated {fetchedDate}</span>
      </header>

      {/* ── Insight Summary banner ── */}
      {data.insightSummary && (
        <InsightSummary data={data.insightSummary} />
      )}

      {/* ── Top stat cards ── */}
      <div className="stats-row">
        <StatCard
          label="Current Rating"
          value={user.rating}
          sub={user.rank}
          accent={rankColor(user.rank)}
          delta={delta}
        />
        <StatCard
          label="Max Rating"
          value={user.maxRating}
          sub={user.maxRank}
          accent={rankColor(user.maxRank)}
        />
        <StatCard
          label="Problems Solved"
          value={insights.totalSolved}
          sub="unique AC"
        />
        <StatCard
          label="Contests"
          value={insights.contestsParticipated}
          sub="rated contests"
        />
        <StatCard
          label="Longest Streak"
          value={`${insights.longestStreak}d`}
          sub="consecutive days"
        />
        <StatCard
          label="Best Rating Gain"
          value={`+${insights.bestRatingGain}`}
          sub="single contest"
          accent="var(--accent)"
        />
      </div>

      {/* ── Charts row 1: Rating + Solved over time ── */}
      <div className="grid grid-2" style={{ marginBottom: "1rem" }}>
        <Panel
          title="Rating History"
          sub={`${ratingHistory.length} contests`}
        >
          <RatingChart data={ratingHistory} />
        </Panel>

        <Panel
          title="Problems Solved Over Time"
          sub="cumulative unique AC"
        >
          <SolvedOverTimeChart data={solvedOverTime} />
        </Panel>
      </div>

      {/* ── Charts row 2: Tags + Insights ── */}
      <div className="grid grid-2">
        <Panel
          title="Problem Tags"
          sub="top 15 by solve count"
        >
          <TagDistributionChart data={tagCounts} topN={15} />
        </Panel>

        <Panel title="Insights">
          <InsightsPanel insights={insights} />
        </Panel>
      </div>

    </div>
    </>
  );
}
