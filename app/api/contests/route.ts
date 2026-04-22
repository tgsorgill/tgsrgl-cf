// app/api/contests/route.ts
// Returns:
//   participated  – user's rated contest history with performance data
//   upcoming      – future CF contests (next 20)
//   pastContests  – ALL finished CF rounds from the last 2 years
//                   (regardless of whether the user entered)
// All display times in GMT+8.

import { NextResponse } from "next/server";
import { fetchRatingHistory } from "@/lib/codeforces";
import { format } from "date-fns";
import type { ContestEntry, UpcomingContest, PastContest } from "@/types";

const HANDLE = "tgsrgl";

/** Format a unix timestamp as a readable GMT+8 string */
function fmtGMT8(unixSec: number, fmt: string): string {
  return format(new Date((unixSec + 8 * 3600) * 1000), fmt) + " GMT+8";
}

// Raw CF contest shape from contest.list
interface RawContest {
  id: number;
  name: string;
  type: string;
  phase: string;
  durationSeconds: number;
  startTimeSeconds: number;
}

// ── Fetch all contests from CF (upcoming + past) ──────────────────────────────
async function fetchAllContests(): Promise<RawContest[]> {
  const res = await fetch(
    "https://codeforces.com/api/contest.list?gym=false",
    { next: { revalidate: 3600 } }
  );
  if (!res.ok) throw new Error(`CF contest.list HTTP ${res.status}`);
  const json = await res.json();
  if (json.status !== "OK") throw new Error("CF contest.list API error");
  return json.result as RawContest[];
}

// ── Build upcoming list (next 20 future contests) ─────────────────────────────
function buildUpcoming(all: RawContest[]): UpcomingContest[] {
  return all
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
    .slice(0, 20)
    .map((c) => ({
      id:               c.id,
      name:             c.name,
      type:             c.type,
      phase:            c.phase,
      durationSeconds:  c.durationSeconds,
      startTimeSeconds: c.startTimeSeconds,
      startDate:        fmtGMT8(c.startTimeSeconds, "MMM d, yyyy HH:mm"),
    }));
}

// ── Build pastContests (last 2 years of finished rounds) ──────────────────────
function buildPastContests(all: RawContest[]): PastContest[] {
  const twoYearsAgo = Math.floor(Date.now() / 1000) - 2 * 365 * 24 * 3600;
  return all
    .filter(
      (c) =>
        c.phase === "FINISHED" &&
        c.startTimeSeconds >= twoYearsAgo
    )
    .sort((a, b) => b.startTimeSeconds - a.startTimeSeconds) // newest first
    .map((c) => ({
      id:               c.id,
      name:             c.name,
      type:             c.type,
      durationSeconds:  c.durationSeconds,
      startTimeSeconds: c.startTimeSeconds,
      date:             fmtGMT8(c.startTimeSeconds, "MMM d, yyyy HH:mm"),
    }));
}

// ── Compute performance trend per participated contest ────────────────────────
function computeTrend(
  changes: { oldRating: number; newRating: number }[],
  idx: number
): ContestEntry["trend"] {
  const window = changes.slice(Math.max(0, idx - 2), idx + 1);
  const avgDelta =
    window.reduce((s, c) => s + (c.newRating - c.oldRating), 0) / window.length;
  if (avgDelta > 20)  return "improving";
  if (avgDelta < -20) return "declining";
  return "stable";
}

// ── GET handler ───────────────────────────────────────────────────────────────
export async function GET() {
  try {
    const [ratingChanges, allContests] = await Promise.all([
      fetchRatingHistory(HANDLE),
      fetchAllContests(),
    ]);

    const participated: ContestEntry[] = ratingChanges.map((c, idx) => ({
      contestId:        c.contestId,
      contestName:      c.contestName,
      date:             fmtGMT8(c.ratingUpdateTimeSeconds, "MMM d, yyyy HH:mm"),
      startTimeSeconds: c.ratingUpdateTimeSeconds,
      rank:             c.rank,
      oldRating:        c.oldRating,
      newRating:        c.newRating,
      ratingChange:     c.newRating - c.oldRating,
      trend:            computeTrend(ratingChanges, idx),
    }));

    return NextResponse.json({
      ok:           true,
      participated,
      upcoming:     buildUpcoming(allContests),
      pastContests: buildPastContests(allContests),
      fetchedAt:    Date.now(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/contests]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
