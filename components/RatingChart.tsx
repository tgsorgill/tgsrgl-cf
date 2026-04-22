"use client";
// components/RatingChart.tsx
// Line chart: rating over time with a PROPORTIONAL time axis.
// Points are spaced by actual calendar distance — long inactive periods show
// as wide gaps, bursts of contests cluster together. Uses unixMs on XAxis.

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { format } from "date-fns";
import type { RatingPoint } from "@/types";

const RANK_LINES = [
  { rating: 1200, label: "Pupil",      color: "#77ff77" },
  { rating: 1400, label: "Specialist", color: "#77ddbb" },
  { rating: 1600, label: "Expert",     color: "#aaaaff" },
  { rating: 1900, label: "CM",         color: "#ff88ff" },
  { rating: 2100, label: "Master",     color: "#ffcc88" },
  { rating: 2400, label: "GM",         color: "#ff7777" },
];

function rankColor(rating: number): string {
  return [...RANK_LINES].reverse().find((r) => rating >= r.rating)?.color ?? "#808080";
}

interface DotProps { cx?: number; cy?: number; payload?: RatingPoint; }
function RatingDot({ cx = 0, cy = 0, payload }: DotProps) {
  return <circle cx={cx} cy={cy} r={4} fill={rankColor(payload?.rating ?? 0)} stroke="none" />;
}

interface TipProps {
  active?: boolean;
  payload?: { payload: RatingPoint }[];
}
function CustomTooltip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="tooltip-date">{d.date}</div>
      <div className="tooltip-title">{d.contestName}</div>
      <div>Rating: <strong>{d.rating}</strong></div>
      <div>Rank: #{d.rank}</div>
    </div>
  );
}

interface Props { data: RatingPoint[]; height?: number; }

export default function RatingChart({ data, height = 280 }: Props) {
  if (data.length === 0) return <div className="empty-chart">No contest data</div>;

  const minRating = Math.max(0, Math.min(...data.map((d) => d.rating)) - 100);
  const maxRating = Math.max(...data.map((d) => d.rating)) + 100;
  const minMs = data[0].unixMs;
  const maxMs = data[data.length - 1].unixMs;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />

        {RANK_LINES.map(({ rating, label, color }) =>
          rating >= minRating && rating <= maxRating ? (
            <ReferenceLine
              key={rating} y={rating} stroke={color}
              strokeDasharray="4 4" strokeOpacity={0.25}
              label={{ value: label, fill: color, fontSize: 10, opacity: 0.45 }}
            />
          ) : null
        )}

        {/* Proportional time: spacing reflects actual elapsed time between contests */}
        <XAxis
          dataKey="unixMs"
          type="number"
          scale="time"
          domain={[minMs, maxMs]}
          tickCount={8}
          tickFormatter={(v: number) => format(new Date(v), "MMM ''yy")}
          tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
        />
        <YAxis
          domain={[minRating, maxRating]}
          tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          tickLine={false} axisLine={false} width={45}
        />
        <Tooltip content={<CustomTooltip />} />
        <Line
          type="monotone" dataKey="rating"
          stroke="var(--accent)" strokeWidth={2}
          dot={<RatingDot />} activeDot={{ r: 6, fill: "var(--accent)" }}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
