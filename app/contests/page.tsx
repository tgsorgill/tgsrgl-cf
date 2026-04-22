"use client";
// app/contests/page.tsx
// Default view: Calendar (upcoming + participated + all past CF rounds).
// List view: Upcoming cards + sortable history table.
// Always visible: proportional Rating History chart + Solved Over Time chart.

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Nav from "@/components/Nav";
import ContestCalendar from "@/components/ContestCalendar";
import RatingChart from "@/components/RatingChart";
import SolvedOverTimeChart from "@/components/SolvedOverTimeChart";
import type { ContestEntry, UpcomingContest, PastContest, PlatformData } from "@/types";

// ── API response types ────────────────────────────────────────────────────────
interface ContestsResponse {
  ok: boolean;
  participated: ContestEntry[];
  upcoming:     UpcomingContest[];
  pastContests: PastContest[];
  fetchedAt:    number;
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function trendIcon(t: ContestEntry["trend"]): { icon: string; color: string } {
  if (t === "improving") return { icon: "▲", color: "#4ade80" };
  if (t === "declining") return { icon: "▼", color: "#f87171" };
  return                        { icon: "─", color: "#5a7a8a" };
}
function deltaColor(d: number) { return d > 0 ? "#4ade80" : d < 0 ? "#f87171" : "#5a7a8a"; }
function durationLabel(secs: number) {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

type SortMode = "newest" | "best_gain" | "worst";
type ViewMode = "calendar" | "list";

function Loading() {
  return (
    <div className="loading-screen">
      <div className="spinner" />
      <span className="loading-text">Fetching contest data…</span>
    </div>
  );
}

// ── Panel wrapper ─────────────────────────────────────────────────────────────
function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="panel" style={{ marginBottom: "1rem" }}>
      <div className="panel-header">
        <span className="panel-title">{title}</span>
        {sub && <span className="panel-sub">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Upcoming card (list view) ─────────────────────────────────────────────────
function UpcomingCard({ contest: c }: { contest: UpcomingContest }) {
  const diffMin = Math.round((c.startTimeSeconds * 1000 - Date.now()) / 60000);
  const soon    = diffMin <= 1440;
  const href    = soon ? `https://codeforces.com/contest/${c.id}` : "https://codeforces.com/contests";
  const label   =
    diffMin < 60   ? `in ${diffMin}m` :
    diffMin < 1440 ? `in ${Math.round(diffMin / 60)}h` :
                     `in ${Math.round(diffMin / 1440)}d`;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="upcoming-card">
      <div className="upcoming-name">{c.name}</div>
      <div className="upcoming-meta">
        <span className="upcoming-date">{c.startDate}</span>
        <span className="upcoming-duration">{durationLabel(c.durationSeconds)}</span>
        <span className="upcoming-starts-in" style={{ color: soon ? "var(--accent)" : "var(--muted)" }}>
          {label}
        </span>
      </div>
    </a>
  );
}

// ── History table row ─────────────────────────────────────────────────────────
function ContestRow({ contest: c }: { contest: ContestEntry }) {
  const trend = trendIcon(c.trend);
  const href  = `https://codeforces.com/contest/${c.contestId}`;
  return (
    <tr className="contest-row">
      <td className="contest-date">{c.date}</td>
      <td className="contest-name-cell">
        <a href={href} target="_blank" rel="noopener noreferrer">{c.contestName}</a>
      </td>
      <td className="contest-rank">#{c.rank}</td>
      <td className="contest-rating">{c.newRating}</td>
      <td className="contest-delta" style={{ color: deltaColor(c.ratingChange) }}>
        {c.ratingChange > 0 ? "+" : ""}{c.ratingChange}
      </td>
      <td className="contest-trend" style={{ color: trend.color }} title={c.trend}>{trend.icon}</td>
    </tr>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function ContestsPage() {
  const [contests, setContests] = useState<ContestsResponse | null>(null);
  const [cfData,   setCfData]   = useState<PlatformData | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("calendar");
  const [sort,     setSort]     = useState<SortMode>("newest");

  useEffect(() => {
    // Fetch contest data and CF data (for charts) in parallel
    Promise.all([
      fetch("/api/contests").then((r) => r.json()),
      fetch("/api/codeforces").then((r) => r.json()),
    ])
      .then(([contestsJson, cfJson]) => {
        if (!contestsJson.ok) throw new Error(contestsJson.error ?? "Contest API error");
        if (!cfJson.ok)       throw new Error(cfJson.error       ?? "CF API error");
        setContests(contestsJson as ContestsResponse);
        setCfData(cfJson.data as PlatformData);
      })
      .catch((e) => setError(String(e.message)))
      .finally(() => setLoading(false));
  }, []);

  const sorted = useMemo(() => {
    if (!contests) return [];
    const copy = [...contests.participated];
    if (sort === "newest")    return copy.reverse();
    if (sort === "best_gain") return copy.sort((a, b) => b.ratingChange - a.ratingChange);
    if (sort === "worst")     return copy.sort((a, b) => a.ratingChange - b.ratingChange);
    return copy;
  }, [contests, sort]);

  const summary = useMemo(() => {
    if (!contests?.participated.length) return null;
    const gains = contests.participated.map((c) => c.ratingChange);
    return {
      total:    contests.participated.length,
      best:     Math.max(...gains),
      worst:    Math.min(...gains),
      avgDelta: Math.round(gains.reduce((a, b) => a + b, 0) / gains.length),
    };
  }, [contests]);

  return (
    <>
      <Nav />
      <div className="page-wrapper">

        {/* Header */}
        <div className="contests-header">
          <div>
            <h1 className="contests-title">Contest Tracker</h1>
            {contests && (
              <span className="fetched-time">
                updated {new Date(contests.fetchedAt).toLocaleString()} · times in GMT+8
              </span>
            )}
          </div>
          <Link href="/" className="nav-link" style={{ fontSize: "0.8rem" }}>← Dashboard</Link>
        </div>

        {loading && <Loading />}
        {error && (
          <div className="error-box"><strong>Failed to load contests</strong><br />{error}</div>
        )}

        {contests && cfData && (
          <>
            {/* Summary stat bar */}
            {summary && (
              <div className="stats-row" style={{ marginBottom: "1rem" }}>
                <div className="stat-card">
                  <span className="stat-label">Entered</span>
                  <span className="stat-value">{summary.total}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Best Gain</span>
                  <span className="stat-value" style={{ color: "var(--accent)" }}>+{summary.best}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Worst Loss</span>
                  <span className="stat-value" style={{ color: "var(--danger)" }}>{summary.worst}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Avg Δ Rating</span>
                  <span className="stat-value"
                    style={{ color: summary.avgDelta >= 0 ? "var(--accent)" : "var(--danger)" }}>
                    {summary.avgDelta > 0 ? "+" : ""}{summary.avgDelta}
                  </span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Upcoming</span>
                  <span className="stat-value" style={{ color: "var(--accent2)" }}>
                    {contests.upcoming.length}
                  </span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Past (2yr)</span>
                  <span className="stat-value" style={{ color: "var(--muted)" }}>
                    {contests.pastContests.length}
                  </span>
                </div>
              </div>
            )}

            {/* ── Proportional charts — always visible ── */}
            <div className="grid grid-2" style={{ marginBottom: "1rem" }}>
              <Panel title="Rating History" sub="proportional to time — gaps show inactivity">
                <RatingChart data={cfData.ratingHistory} height={240} />
              </Panel>
              <Panel title="Problems Solved Over Time" sub="proportional — flat = no activity">
                <SolvedOverTimeChart data={cfData.solvedOverTime} height={240} />
              </Panel>
            </div>

            {/* ── Main panel: calendar / list toggle ── */}
            <div className="panel">
              <div className="panel-header">
                <span className="panel-title">
                  {viewMode === "calendar" ? "All Contests" : "Contest History"}
                </span>
                <div className="contest-controls">
                  <div className="control-group">
                    <button
                      className={`ctrl-btn ${viewMode === "calendar" ? "ctrl-btn-active" : ""}`}
                      onClick={() => setViewMode("calendar")}
                    >◫ Calendar</button>
                    <button
                      className={`ctrl-btn ${viewMode === "list" ? "ctrl-btn-active" : ""}`}
                      onClick={() => setViewMode("list")}
                    >☰ List</button>
                  </div>
                  {viewMode === "list" && (
                    <div className="control-group">
                      {(["newest", "best_gain", "worst"] as SortMode[]).map((s) => (
                        <button key={s}
                          className={`ctrl-btn ${sort === s ? "ctrl-btn-active" : ""}`}
                          onClick={() => setSort(s)}>
                          {s === "newest" ? "Newest" : s === "best_gain" ? "Best Gain" : "Worst"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Calendar: shows upcoming + participated + all past CF contests */}
              {viewMode === "calendar" && (
                <ContestCalendar
                  upcoming={contests.upcoming}
                  participated={contests.participated}
                  pastContests={contests.pastContests}
                />
              )}

              {/* List: upcoming cards + history table */}
              {viewMode === "list" && (
                <>
                  {contests.upcoming.length > 0 && (
                    <div style={{ marginBottom: "1.5rem" }}>
                      <div className="list-section-label">Upcoming ({contests.upcoming.length})</div>
                      <div className="upcoming-grid">
                        {contests.upcoming.slice(0, 6).map((c) => (
                          <UpcomingCard key={c.id} contest={c} />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="list-section-label">History ({contests.participated.length})</div>
                  <div className="table-wrapper">
                    <table className="contest-table">
                      <thead>
                        <tr>
                          <th>Date</th><th>Contest</th><th>Rank</th>
                          <th>Rating</th><th>Change</th><th>Trend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sorted.map((c) => <ContestRow key={c.contestId} contest={c} />)}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
