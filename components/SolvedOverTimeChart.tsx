"use client";
// components/SolvedOverTimeChart.tsx
// Area chart: cumulative problems solved with a PROPORTIONAL time axis.
// Flat horizontal stretches = inactive periods. Steep climbs = grind bursts.
// Uses unixMs so real calendar gaps are represented accurately.

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";
import type { SolvedOverTime } from "@/types";

interface TipProps {
  active?: boolean;
  payload?: { payload: SolvedOverTime; value: number }[];
}
function CustomTooltip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="tooltip-date">{d.date}</div>
      <div>Total solved: <strong>{d.cumulative}</strong></div>
    </div>
  );
}

interface Props { data: SolvedOverTime[]; height?: number; }

export default function SolvedOverTimeChart({ data, height = 280 }: Props) {
  if (data.length === 0) return <div className="empty-chart">No solved data</div>;

  const minMs = data[0].unixMs;
  const maxMs = data[data.length - 1].unixMs;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <defs>
          <linearGradient id="solvedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="var(--accent2)" stopOpacity={0.3} />
            <stop offset="95%" stopColor="var(--accent2)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />

        {/* Proportional time axis — gaps show actual inactivity periods */}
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
          tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          tickLine={false} axisLine={false} width={45}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone" dataKey="cumulative"
          stroke="var(--accent2)" strokeWidth={2}
          fill="url(#solvedGradient)"
          dot={false} activeDot={{ r: 5, fill: "var(--accent2)" }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
