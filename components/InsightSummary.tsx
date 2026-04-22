"use client";
// components/InsightSummary.tsx
// Displays 2–4 auto-generated natural language sentences at the top of the
// insights section. Purely presentational – sentence logic lives in lib/insightSummary.ts.

import type { InsightSummaryData } from "@/types";

interface Props {
  data: InsightSummaryData;
}

export default function InsightSummary({ data }: Props) {
  if (!data.sentences.length) return null;

  return (
    <div className="insight-summary">
      <div className="insight-summary-label">
        <span className="insight-summary-icon">◈</span>
        AI Summary
      </div>
      <div className="insight-summary-body">
        {data.sentences.map((s, i) => (
          <p key={i} className="insight-summary-sentence">
            {s}
          </p>
        ))}
      </div>
    </div>
  );
}
