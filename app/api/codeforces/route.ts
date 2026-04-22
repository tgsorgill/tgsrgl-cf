// app/api/codeforces/route.ts
// Single API route that aggregates user info, rating history, and submissions
// into one response. The frontend calls this; raw CF calls stay server-side.

// app/api/codeforces/route.ts
import { NextResponse } from "next/server";
import { fetchUser, fetchRatingHistory, fetchSubmissions } from "@/lib/codeforces";
import {
  buildRatingHistory,
  buildSolvedOverTime,
  buildTagCounts,
  buildInsights,
} from "@/lib/dataProcessing";
import { buildBehaviorInsights } from "@/lib/behaviorAnalysis";
import { buildStruggleInsights }  from "@/lib/struggleAnalysis";
import { buildSelfDiscovery }     from "@/lib/selfDiscovery";
import { buildInsightSummary }    from "@/lib/insightSummary";
import { buildFocusRoadmap }      from "@/lib/focusRoadmap";
import { buildHarshTruths }       from "@/lib/harshTruths";
import { buildAdvancedAnalysis }  from "@/lib/advancedAnalysis";
import type { PlatformData } from "@/types";

const HANDLE = "tgsrgl";

export async function GET() {
  try {
    const [user, ratingChanges, submissions] = await Promise.all([
      fetchUser(HANDLE),
      fetchRatingHistory(HANDLE),
      fetchSubmissions(HANDLE),
    ]);

    const tagCounts        = buildTagCounts(submissions);
    const insights         = buildInsights(submissions, ratingChanges);
    const behaviorInsights = buildBehaviorInsights(submissions);
    const struggleInsights = buildStruggleInsights(submissions);
    const selfDiscovery    = buildSelfDiscovery(submissions, ratingChanges, user.rating);
    const focusRoadmap     = buildFocusRoadmap(tagCounts, struggleInsights, selfDiscovery, user.rating);
    const harshTruths      = buildHarshTruths(insights, behaviorInsights, struggleInsights, selfDiscovery, focusRoadmap);
    const insightSummary   = buildInsightSummary(insights, behaviorInsights, struggleInsights, selfDiscovery);
    const advancedAnalysis = buildAdvancedAnalysis(submissions, ratingChanges, user.rating);

    const data: PlatformData = {
      platform: "codeforces",
      handle: HANDLE,
      user,
      ratingHistory:  buildRatingHistory(ratingChanges),
      solvedOverTime: buildSolvedOverTime(submissions),
      tagCounts,
      insights,
      behaviorInsights,
      struggleInsights,
      selfDiscovery,
      insightSummary,
      focusRoadmap,
      harshTruths,
      advancedAnalysis,
    };

    return NextResponse.json({ ok: true, data, fetchedAt: Date.now() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/codeforces]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
