"use client";
// components/TagDistributionChart.tsx
// Horizontal bar chart of top N problem tags by solved count.

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import type { TagCount } from "@/types";

// Gradient palette – cycles through accent colours for variety
const COLORS = [
  "#4ade80", "#38bdf8", "#f472b6", "#fb923c",
  "#a78bfa", "#34d399", "#facc15", "#60a5fa",
];

interface TooltipProps {
  active?: boolean;
  payload?: { payload: TagCount; value: number }[];
}

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div style={{ fontWeight: 700 }}>{d.tag}</div>
      <div>{d.count} problems solved</div>
    </div>
  );
}

interface Props {
  data: TagCount[];
  topN?: number;
}

export default function TagDistributionChart({ data, topN = 15 }: Props) {
  const slice = data.slice(0, topN);
  if (slice.length === 0) return <div className="empty-chart">No tag data</div>;

  return (
    <ResponsiveContainer width="100%" height={Math.max(300, slice.length * 26)}>
      <BarChart
        layout="vertical"
        data={slice}
        margin={{ top: 4, right: 30, bottom: 4, left: 0 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          horizontal={false}
          stroke="rgba(255,255,255,0.05)"
        />
        <XAxis
          type="number"
          tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          tickLine={false}
          axisLine={{ stroke: "var(--border)" }}
        />
        <YAxis
          type="category"
          dataKey="tag"
          tick={{ fill: "var(--fg)", fontSize: 12, fontFamily: "var(--font-mono)" }}
          tickLine={false}
          axisLine={false}
          width={130}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="count" radius={[0, 3, 3, 0]}>
          {slice.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
