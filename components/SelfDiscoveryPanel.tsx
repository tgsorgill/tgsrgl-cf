"use client";
// components/SelfDiscoveryPanel.tsx
// Renders the seven self-discovery insight sections.
// Each section is a small, self-contained sub-component.

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell,
} from "recharts";
import type { SelfDiscoveryInsights } from "@/types";

// ── Shared tooltip ────────────────────────────────────────────────────────────
function ChartTooltip({
  active, payload, label,
}: {
  active?: boolean;
  payload?: { value: number; name: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="tooltip-date">{label}</div>
      {payload.map((p, i) => (
        <div key={i}>{p.name}: <strong>{p.value}</strong></div>
      ))}
    </div>
  );
}

// ── 1. Difficulty Progression ─────────────────────────────────────────────────
function DifficultySection({ d }: { d: SelfDiscoveryInsights }) {
  const trendLabel = {
    progressing: { text: "Progressing ↑",  color: "var(--accent)"  },
    stable:      { text: "Stable →",        color: "var(--accent2)" },
    regressing:  { text: "Regressing ↓",    color: "var(--danger)"  },
  }[d.difficultyTrend];

  return (
    <div className="sd-section">
      <div className="sd-section-header">
        <span className="sd-section-title">Difficulty Progression</span>
        <span className="sd-badge" style={{ color: trendLabel.color }}>
          {trendLabel.text}
        </span>
      </div>
      {d.stuckRange && (
        <div className="sd-alert">
          ⚠ You appear stuck in the <strong>{d.stuckRange}</strong> range — try pushing slightly harder.
        </div>
      )}
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={d.difficultyBands.filter((b) => b.count > 0)} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="range" tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
          <Bar dataKey="count" radius={[3, 3, 0, 0]}>
            {d.difficultyBands.map((b, i) => (
              <Cell key={i} fill={`hsl(${140 - i * 18}, 70%, 60%)`} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 2 + 3. Efficiency & First-Attempt ─────────────────────────────────────────
function EfficiencySection({ d }: { d: SelfDiscoveryInsights }) {
  const trendLabel = {
    improving: { text: "Improving",  color: "var(--accent)"  },
    stable:    { text: "Stable",     color: "var(--accent2)" },
    declining: { text: "Declining",  color: "var(--danger)"  },
  }[d.efficiencyTrend];

  // Only show last 12 months for readability
  const points = d.efficiencyPoints.slice(-12);

  return (
    <div className="sd-section">
      <div className="sd-section-header">
        <span className="sd-section-title">Solving Efficiency</span>
        <span className="sd-badge" style={{ color: trendLabel.color }}>{trendLabel.text}</span>
      </div>
      <div className="sd-stat-row">
        <div className="sd-mini-stat">
          <span className="sd-mini-label">Avg attempts (all-time)</span>
          <span className="sd-mini-val">{d.avgAttemptsAllTime}</span>
        </div>
        <div className="sd-mini-stat">
          <span className="sd-mini-label">Avg attempts (recent 3mo)</span>
          <span className="sd-mini-val"
            style={{ color: d.avgAttemptsRecent < d.avgAttemptsAllTime ? "var(--accent)" : "var(--danger)" }}>
            {d.avgAttemptsRecent}
          </span>
        </div>
        <div className="sd-mini-stat">
          <span className="sd-mini-label">First-attempt success</span>
          <span className="sd-mini-val" style={{ color: "var(--accent2)" }}>{d.firstAttemptRate}%</span>
        </div>
      </div>
      {points.length >= 3 && (
        <ResponsiveContainer width="100%" height={130}>
          <LineChart data={points} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} tickFormatter={(v) => v.slice(5)} />
            <YAxis tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="avgAttempts" stroke="var(--accent2)" strokeWidth={2} dot={false} name="avg attempts" />
          </LineChart>
        </ResponsiveContainer>
      )}
      {/* First-attempt by difficulty */}
      {d.firstAttemptByDiff.length > 0 && (
        <div className="sd-diff-grid">
          {d.firstAttemptByDiff.map((b) => (
            <div key={b.range} className="sd-diff-cell">
              <span className="sd-diff-range">{b.range}</span>
              <div className="sd-diff-bar-track">
                <div className="sd-diff-bar-fill"
                  style={{ width: `${b.rate}%`, background: `hsl(${b.rate * 1.2}, 70%, 55%)` }} />
              </div>
              <span className="sd-diff-rate">{b.rate}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 4 + 5. Topic Avoidance + Comeback ────────────────────────────────────────
function AvoidanceSection({ d }: { d: SelfDiscoveryInsights }) {
  return (
    <div className="sd-section">
      <div className="sd-section-header">
        <span className="sd-section-title">Topic Avoidance</span>
      </div>
      {d.avoidedTopics.length > 0 ? (
        <>
          <p className="sd-desc">These tags appear frequently in your attempted problems but have a low solve rate:</p>
          <div className="sd-tag-list">
            {d.avoidedTopics.map((t) => (
              <span key={t} className="sd-avoided-tag">{t}</span>
            ))}
          </div>
        </>
      ) : (
        <p className="sd-desc sd-ok">No significant topic avoidance detected.</p>
      )}

      <div className="sd-section-header" style={{ marginTop: "1rem" }}>
        <span className="sd-section-title">Comeback Ability</span>
        <span className="sd-badge" style={{ color: d.comebackRate >= 70 ? "var(--accent)" : "var(--danger)" }}>
          {d.comebackRate}% comeback rate
        </span>
      </div>
      <div className="sd-stat-row">
        <div className="sd-mini-stat">
          <span className="sd-mini-label">Problems solved after failures</span>
          <span className="sd-mini-val">{d.comebackRate}%</span>
        </div>
        <div className="sd-mini-stat">
          <span className="sd-mini-label">Persistence score</span>
          <span className="sd-mini-val" style={{ color: d.persistenceScore >= 60 ? "var(--accent)" : "var(--muted)" }}>
            {d.persistenceScore} / 100
          </span>
        </div>
      </div>
    </div>
  );
}

// ── 6 + 7. Overconfidence + Momentum ─────────────────────────────────────────
function MomentumSection({ d }: { d: SelfDiscoveryInsights }) {
  const momentumColor = {
    hot:     "var(--accent)",
    cold:    "var(--danger)",
    neutral: "var(--muted)",
  }[d.currentMomentum];

  const momentumEmoji = { hot: "🔥", cold: "🧊", neutral: "→" }[d.currentMomentum];

  return (
    <div className="sd-section">
      <div className="sd-section-header">
        <span className="sd-section-title">Momentum</span>
        <span className="sd-badge" style={{ color: momentumColor }}>
          {momentumEmoji} {d.currentMomentum}
        </span>
      </div>

      {d.overconfidenceScore >= 30 && (
        <div className="sd-alert sd-alert-warn" style={{ marginBottom: "0.75rem" }}>
          ⚡ Overconfidence score: <strong>{d.overconfidenceScore}/100</strong> — you frequently attempt problems above rating {d.overconfidenceThreshold} with low success. Consider reinforcing the {d.overconfidenceThreshold - 300}–{d.overconfidenceThreshold} range first.
        </div>
      )}

      <div className="sd-streak-list">
        {[...d.hotStreaks, ...d.coldStreaks]
          .sort((a, b) => a.startDate.localeCompare(b.startDate))
          .slice(-5)
          .map((s, i) => (
            <div key={i} className="sd-streak-row">
              <span className="sd-streak-type" style={{ color: s.type === "hot" ? "var(--accent)" : "var(--danger)" }}>
                {s.type === "hot" ? "▲ Hot" : "▼ Cold"}
              </span>
              <span className="sd-streak-dates">{s.startDate} → {s.endDate}</span>
              <span className="sd-streak-len">{s.length}d</span>
              <span className="sd-streak-avg">{s.avgPerDay}/day</span>
            </div>
          ))}
        {d.hotStreaks.length === 0 && d.coldStreaks.length === 0 && (
          <p className="sd-desc">No significant momentum streaks detected yet.</p>
        )}
      </div>
      {d.longestHotStreak > 0 && (
        <div className="sd-footer-note">
          Longest hot streak: <strong style={{ color: "var(--accent)" }}>{d.longestHotStreak} days</strong>
        </div>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
interface Props {
  insights: SelfDiscoveryInsights;
}

export default function SelfDiscoveryPanel({ insights }: Props) {
  return (
    <div className="sd-grid">
      <DifficultySection d={insights} />
      <EfficiencySection d={insights} />
      <AvoidanceSection  d={insights} />
      <MomentumSection   d={insights} />
    </div>
  );
}
