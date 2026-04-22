"use client";
// components/StatCard.tsx
// A single metric tile: label, value, optional sub-label and accent colour.

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string; // Tailwind-style inline colour or CSS variable
  delta?: number;  // positive = green, negative = red
}

export default function StatCard({ label, value, sub, accent, delta }: Props) {
  const deltaColor =
    delta === undefined ? "" : delta >= 0 ? "#4ade80" : "#f87171";

  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <span className="stat-value" style={accent ? { color: accent } : {}}>
        {value}
      </span>
      {sub && <span className="stat-sub">{sub}</span>}
      {delta !== undefined && (
        <span className="stat-delta" style={{ color: deltaColor }}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}
        </span>
      )}
    </div>
  );
}
