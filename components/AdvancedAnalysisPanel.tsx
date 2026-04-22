"use client";
// components/AdvancedAnalysisPanel.tsx
// Renders all 20 advanced analyses in 5 category sections.
// Each section has 4 analysis cards in a responsive grid.

import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, ReferenceLine,
} from "recharts";
import type { AdvancedAnalysis } from "@/types";

// ── Shared mini primitives ────────────────────────────────────────────────────

function ChartTip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label && <div className="tooltip-date">{label}</div>}
      {payload.map((p, i) => <div key={i}>{p.name}: <strong>{p.value}</strong></div>)}
    </div>
  );
}

/** A single large number with optional unit and colour */
function BigNum({ value, unit, color }: { value: string | number; unit?: string; color?: string }) {
  return (
    <div className="adv-bignum" style={{ color: color ?? "var(--fg)" }}>
      {value}<span className="adv-bignum-unit">{unit}</span>
    </div>
  );
}

/** Simple inline horizontal bar (CSS only, no Recharts) */
function MiniBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="adv-minibar-track">
      <div className="adv-minibar-fill" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
    </div>
  );
}

/** Card wrapper used by every analysis */
function ACard({
  title, num, sub, color, children, wide,
}: {
  title: string;
  num?: string | number;
  sub?: string;
  color?: string;
  children?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`adv-card ${wide ? "adv-card-wide" : ""}`}>
      <div className="adv-card-title">{title}</div>
      {(num !== undefined || sub) && (
        <div className="adv-card-top">
          {num !== undefined && <BigNum value={num} color={color} />}
          {sub && <span className="adv-card-sub">{sub}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

/** Verdict pill */
function Verdict({ text }: { text: string }) {
  return <p className="adv-verdict">{text}</p>;
}

// Score bar 0–100
function ScoreBar({ score, label }: { score: number; label?: string }) {
  const color = score >= 70 ? "#f87171" : score >= 40 ? "#fbbf24" : "#4ade80";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
      {label && <span className="adv-card-sub" style={{ marginBottom: 0 }}>{label}</span>}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <MiniBar pct={score} color={color} />
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color, fontWeight: 700, minWidth: 28 }}>{score}</span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 1: Learning & Retention
// ════════════════════════════════════════════════════════════════════════════

function Cat1Learning({ d }: { d: AdvancedAnalysis }) {
  const { reattempt, retryPersistence, silentPeriod, learningLag } = d;

  return (
    <div className="adv-cat-grid">
      {/* 1. Re-attempt */}
      <ACard title="Re-attempt Behavior" num={`${reattempt.reattemptRate}%`} sub="of failed problems revisited"
        color={reattempt.reattemptRate >= 50 ? "var(--accent)" : "var(--danger)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Avg gap</span><span className="adv-stat-val">{reattempt.avgGapDays}d</span></div>
          <div><span className="adv-stat-label">Retry success</span><span className="adv-stat-val" style={{ color: "var(--accent)" }}>{reattempt.secondAttemptSuccessRate}%</span></div>
        </div>
        {reattempt.topReattempted.length > 0 && (
          <div className="adv-small-list">
            {reattempt.topReattempted.slice(0, 3).map((p, i) => (
              <div key={i} className="adv-list-row">
                <span className="adv-list-name">{p.name}</span>
                <span className="adv-list-badge" style={{ color: p.succeeded ? "var(--accent)" : "var(--danger)" }}>
                  {p.gapDays}d later {p.succeeded ? "✓" : "✗"}
                </span>
              </div>
            ))}
          </div>
        )}
        <Verdict text={reattempt.reattemptRate >= 50 ? "You revisit failures — strong learning habit." : "You abandon most failed problems without returning."} />
      </ACard>

      {/* 13. Retry Persistence */}
      <ACard title="Retry Persistence Curve" num={retryPersistence.medianAttempts} sub="median attempts per problem">
        {retryPersistence.histogram.length > 0 && (
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={retryPersistence.histogram} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="attempts" tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 10, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              {retryPersistence.dropOffPoint > 0 && (
                <ReferenceLine x={retryPersistence.dropOffPoint} stroke="var(--danger)" strokeDasharray="3 3" label={{ value: "drop-off", fill: "var(--danger)", fontSize: 9 }} />
              )}
              <Bar dataKey="count" name="problems" radius={[2,2,0,0]}>
                {retryPersistence.histogram.map((_, i) => (
                  <Cell key={i} fill={i < retryPersistence.dropOffPoint ? "var(--accent2)" : "var(--muted)"} fillOpacity={0.7} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <Verdict text={`You stop retrying around ${retryPersistence.dropOffPoint} attempts. Max observed: ${retryPersistence.maxAttempts}.`} />
      </ACard>

      {/* 15. Silent Period */}
      <ACard title="Silent Period Impact" num={silentPeriod.longestGapDays > 0 ? `${silentPeriod.longestGapDays}d` : "—"} sub="longest inactivity gap"
        color={silentPeriod.longestGapDays > 30 ? "var(--danger)" : "var(--muted)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Avg Δ after break</span>
            <span className="adv-stat-val" style={{ color: silentPeriod.avgAfterGapDelta > 0 ? "var(--accent)" : "var(--danger)" }}>
              {silentPeriod.avgAfterGapDelta > 0 ? "+" : ""}{silentPeriod.avgAfterGapDelta}
            </span></div>
          <div><span className="adv-stat-label">Gaps detected</span><span className="adv-stat-val">{silentPeriod.periods.length}</span></div>
        </div>
        {silentPeriod.periods.slice(-4).map((p, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name">{p.date} — {p.gapDays}d gap</span>
            <span className="adv-list-badge" style={{ color: p.afterDelta >= 0 ? "var(--accent)" : "var(--danger)" }}>
              {p.afterDelta >= 0 ? "+" : ""}{p.afterDelta}
            </span>
          </div>
        ))}
        <Verdict text={silentPeriod.verdict} />
      </ACard>

      {/* 20. Learning Lag */}
      <ACard title="Learning Lag" num={learningLag.estimatedLagWeeks > 0 ? `~${learningLag.estimatedLagWeeks}wk` : "—"} sub="estimated practice-to-rating lag"
        color="var(--accent2)">
        {learningLag.chart.length >= 4 && (
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={learningLag.chart.slice(-12)} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="week" tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              <Line type="monotone" dataKey="solves" stroke="var(--accent2)" strokeWidth={1.5} dot={false} name="solves" />
              <Line type="monotone" dataKey="futureRatingGain" stroke="var(--accent)" strokeWidth={1.5} dot={false} name="future Δrating" strokeDasharray="3 2" />
            </LineChart>
          </ResponsiveContainer>
        )}
        <Verdict text={learningLag.verdict} />
      </ACard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 2: Mental Game
// ════════════════════════════════════════════════════════════════════════════

function Cat2Mental({ d }: { d: AdvancedAnalysis }) {
  const { tilt, choke, oneProblemAway, clutch } = d;
  const tiltColor = tilt.score >= 50 ? "var(--danger)" : tilt.score >= 25 ? "#fbbf24" : "var(--accent)";

  return (
    <div className="adv-cat-grid">
      {/* 2. Tilt */}
      <ACard title="Tilt Detection" num={tilt.events.length} sub="tilt events detected" color={tiltColor}>
        <ScoreBar score={tilt.score} label="Tilt susceptibility" />
        <div className="adv-row-stats" style={{ marginTop: "0.5rem" }}>
          <div><span className="adv-stat-label">Tilt rate</span><span className="adv-stat-val">{tilt.tiltRate}%</span></div>
          <div><span className="adv-stat-label">Avg drop after WA</span><span className="adv-stat-val">{tilt.avgDropAfterFirstWA}%</span></div>
        </div>
        {tilt.events.slice(0, 3).map((e, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name">{e.contestName.slice(0, 28)}</span>
            <span className="adv-list-badge" style={{ color: "var(--danger)" }}>↓{e.dropPct}% drop</span>
          </div>
        ))}
        <Verdict text={tilt.score >= 50 ? "High tilt susceptibility. One mistake often derails your entire contest." :
          tilt.score >= 20 ? "Mild tilt tendencies. Practice maintaining composure after early failures." : "Good mental resilience — you bounce back from mistakes."} />
      </ACard>

      {/* 4. Choke Index */}
      <ACard title="Choke Index" num={choke.chokeScore} sub="pressure performance drop" color={choke.chokeScore >= 50 ? "var(--danger)" : choke.chokeScore >= 25 ? "#fbbf24" : "var(--accent)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Normal avg Δ</span><span className="adv-stat-val">{choke.normalAvgDelta > 0 ? "+" : ""}{choke.normalAvgDelta}</span></div>
          <div><span className="adv-stat-label">Pressure avg Δ</span>
            <span className="adv-stat-val" style={{ color: choke.pressureAvgDelta > 0 ? "var(--accent)" : "var(--danger)" }}>
              {choke.pressureAvgDelta > 0 ? "+" : ""}{choke.pressureAvgDelta}
            </span></div>
        </div>
        {choke.pressureContests.slice(-3).map((c, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name">{c.name.slice(0, 28)}</span>
            <span className="adv-list-badge" style={{ color: c.delta >= 0 ? "var(--accent)" : "var(--danger)" }}>
              {c.delta >= 0 ? "+" : ""}{c.delta}
            </span>
          </div>
        ))}
        <Verdict text={choke.verdict} />
      </ACard>

      {/* 8. One Problem Away */}
      <ACard title="One Problem Away" num={oneProblemAway.count} sub="narrowly missed contests" color="#fbbf24">
        <div className="adv-row-stats">
          <div>
            <span className="adv-stat-label">Est. missed rating</span>
            <span className="adv-stat-val" style={{ color: "var(--danger)" }}>~{oneProblemAway.estimatedMissedRating}</span>
          </div>
        </div>
        {oneProblemAway.examples.slice(0, 4).map((e, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name">{e.name.slice(0, 28)}</span>
            <span className="adv-list-badge" style={{ color: "var(--danger)" }}>{e.actualDelta}</span>
          </div>
        ))}
        <Verdict text={oneProblemAway.count > 0
          ? `${oneProblemAway.count} contests where solving one more problem likely flips the result.`
          : "No clear missed opportunities in your contest history."} />
      </ACard>

      {/* 19. Clutch Solves */}
      <ACard title="Clutch Solves" num={`${clutch.clutchRate}%`} sub="ACs in last 20% of contest time" color={clutch.clutchRate >= 15 ? "var(--accent)" : "var(--muted)"}>
        {clutch.biggest && (
          <div className="adv-highlight-box">
            <span className="adv-highlight-label">Best clutch</span>
            <span className="adv-highlight-val">{clutch.biggest.problemName}</span>
            <span className="adv-highlight-meta">at {clutch.biggest.relativeTimePct}% of contest · {clutch.biggest.ratingGain > 0 ? "+" : ""}{clutch.biggest.ratingGain} rating</span>
          </div>
        )}
        {clutch.solves.slice(0, 3).map((s, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name">{s.problemName.slice(0, 26)}</span>
            <span className="adv-list-badge" style={{ color: "var(--accent2)" }}>{s.relativeTimePct}%</span>
          </div>
        ))}
        <Verdict text={clutch.clutchRate >= 15 ? "You finish strong — clutch solves are a real pattern."
          : "Most of your solves come early. Consider managing contest time to push for late solves."} />
      </ACard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 3: Speed & Execution
// ════════════════════════════════════════════════════════════════════════════

const QUAD_COLORS: Record<string, string> = {
  "Fast & Accurate":    "var(--accent)",
  "Fast & Sloppy":      "#fbbf24",
  "Slow & Accurate":    "var(--accent2)",
  "Slow & Struggling":  "var(--danger)",
};

function Cat3Speed({ d }: { d: AdvancedAnalysis }) {
  const { speedAccuracy, contestMomentum, tagSwitching, difficultyJump } = d;
  const qColor = QUAD_COLORS[speedAccuracy.quadrant] ?? "var(--muted)";

  return (
    <div className="adv-cat-grid">
      {/* 3. Speed vs Accuracy */}
      <ACard title="Speed vs Accuracy" num={speedAccuracy.quadrant} color={qColor}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Avg time to AC</span><span className="adv-stat-val">{speedAccuracy.avgTimeToSolveMin}m</span></div>
          <div><span className="adv-stat-label">Avg attempts</span><span className="adv-stat-val">{speedAccuracy.avgAttemptsPerSolve}</span></div>
        </div>
        {speedAccuracy.quadrantCounts.length > 0 && (
          <ResponsiveContainer width="100%" height={100}>
            <BarChart data={speedAccuracy.quadrantCounts} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
              <XAxis type="number" tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="label" tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} width={110} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="count" name="problems" radius={[0,2,2,0]}>
                {speedAccuracy.quadrantCounts.map((q, i) => (
                  <Cell key={i} fill={QUAD_COLORS[q.label] ?? "var(--muted)"} fillOpacity={0.7} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <Verdict text={`Fast threshold for you: < ${speedAccuracy.fastThresholdMin}m.`} />
      </ACard>

      {/* 7. Contest Momentum */}
      <ACard title="Contest Momentum" num={contestMomentum.bias === "balanced" ? "Balanced" : contestMomentum.bias === "early" ? "Early Peak" : "Late Finisher"}
        color={contestMomentum.bias === "early" ? "var(--accent)" : contestMomentum.bias === "late" ? "#fbbf24" : "var(--muted)"}>
        <div className="adv-momentum-bars">
          {contestMomentum.distribution.map((phase) => (
            <div key={phase.phase} className="adv-momentum-row">
              <span className="adv-stat-label">{phase.label}</span>
              <MiniBar pct={phase.pct} color={phase.phase === "early" ? "var(--accent)" : phase.phase === "mid" ? "var(--accent2)" : "#fbbf24"} />
              <span className="adv-momentum-pct">{phase.pct}%</span>
            </div>
          ))}
        </div>
        <Verdict text={contestMomentum.verdict} />
      </ACard>

      {/* 9. Tag Switching Cost */}
      <ACard title="Tag Switching Cost" num={tagSwitching.switchCost > 0 ? `+${tagSwitching.switchCost}` : tagSwitching.switchCost.toString()} sub="extra attempts when switching tags"
        color={tagSwitching.switchCost > 0.5 ? "var(--danger)" : "var(--accent)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Same-tag avg</span><span className="adv-stat-val">{tagSwitching.sameTagAvgAttempts}</span></div>
          <div><span className="adv-stat-label">Diff-tag avg</span><span className="adv-stat-val">{tagSwitching.diffTagAvgAttempts}</span></div>
        </div>
        {tagSwitching.worstTransitions.slice(0, 3).map((t, i) => (
          <div key={i} className="adv-list-row">
            <span className="adv-list-name" style={{ fontSize: "0.68rem" }}>{t.from} → {t.to}</span>
            <span className="adv-list-badge">{t.avgAttempts}x</span>
          </div>
        ))}
        <Verdict text={tagSwitching.verdict} />
      </ACard>

      {/* 18. Difficulty Jump */}
      <ACard title="Difficulty Jump Behavior"
        num={difficultyJump.pattern === "gradual" ? "Gradual" : difficultyJump.pattern === "erratic" ? "Erratic" : "Big Jumps"}
        color={difficultyJump.pattern === "gradual" ? "var(--accent)" : difficultyJump.pattern === "erratic" ? "var(--danger)" : "#fbbf24"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Avg jump</span><span className="adv-stat-val">{difficultyJump.avgJumpSize}</span></div>
          <div><span className="adv-stat-label">Variance</span><span className="adv-stat-val">{difficultyJump.jumpVariance}</span></div>
        </div>
        {difficultyJump.histogram.length > 0 && (
          <ResponsiveContainer width="100%" height={90}>
            <BarChart data={difficultyJump.histogram} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="range" tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Bar dataKey="count" name="count" fill="var(--accent2)" fillOpacity={0.7} radius={[2,2,0,0]} />
              <Tooltip content={<ChartTip />} />
            </BarChart>
          </ResponsiveContainer>
        )}
        <Verdict text={difficultyJump.verdict} />
      </ACard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 4: Progress & Efficiency
// ════════════════════════════════════════════════════════════════════════════

function Cat4Progress({ d }: { d: AdvancedAnalysis }) {
  const { overtraining, comfortZoneAbuse, timeToFirstHard, ratingGainEfficiency } = d;

  return (
    <div className="adv-cat-grid">
      {/* 5. Overtraining */}
      <ACard title="Overtraining Detection" num={overtraining.overtainedWeeks} sub="high-grind, zero-gain weeks"
        color={overtraining.overtainedWeeks > 5 ? "var(--danger)" : "var(--accent)"}>
        {overtraining.periods.length > 0 && (
          <ResponsiveContainer width="100%" height={100}>
            <BarChart data={overtraining.periods.slice(-16)} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="weekStart" tick={{ fill: "var(--muted)", fontSize: 8, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} tickFormatter={(v) => v.slice(5)} interval={3} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 8, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="solvesPerWeek" name="solves" radius={[2,2,0,0]}>
                {overtraining.periods.slice(-16).map((p, i) => (
                  <Cell key={i} fill={p.efficient ? "var(--accent)" : "var(--danger)"} fillOpacity={0.6} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <Verdict text={overtraining.verdict} />
      </ACard>

      {/* 10. Comfort Zone Abuse */}
      <ACard title="Comfort Zone Abuse" num={`${comfortZoneAbuse.comfortZonePct}%`} sub="all-time solves below rating−200"
        color={comfortZoneAbuse.comfortZonePct >= 50 ? "var(--danger)" : comfortZoneAbuse.comfortZonePct >= 30 ? "#fbbf24" : "var(--accent)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Recent (3mo)</span>
            <span className="adv-stat-val" style={{ color: comfortZoneAbuse.recentComfortZonePct >= 50 ? "var(--danger)" : "var(--accent)" }}>
              {comfortZoneAbuse.recentComfortZonePct}%
            </span>
          </div>
          <div><span className="adv-stat-label">Farm solves</span><span className="adv-stat-val">{comfortZoneAbuse.totalFarmSolves}</span></div>
        </div>
        <MiniBar pct={comfortZoneAbuse.comfortZonePct} color={comfortZoneAbuse.comfortZonePct >= 50 ? "var(--danger)" : "#fbbf24"} />
        <Verdict text={comfortZoneAbuse.verdict} />
      </ACard>

      {/* 14. Time to First Hard */}
      <ACard title="Time to First Hard Solve" sub={`Progression: ${timeToFirstHard.progressionSpeed}`}
        color={timeToFirstHard.progressionSpeed === "fast" ? "var(--accent)" : timeToFirstHard.progressionSpeed === "slow" ? "var(--danger)" : "var(--accent2)"}>
        <div className="adv-milestone-list">
          {timeToFirstHard.milestones.filter((m) => m.achieved || m.rating <= 1800).map((m) => (
            <div key={m.rating} className="adv-milestone-row">
              <span className="adv-milestone-label" style={{ color: m.achieved ? "var(--fg)" : "var(--muted)" }}>
                {m.achieved ? "✓" : "○"} {m.label}
              </span>
              {m.achieved && m.date ? (
                <span className="adv-milestone-date">{m.date}</span>
              ) : (
                <span className="adv-milestone-date" style={{ color: "var(--muted)" }}>—</span>
              )}
            </div>
          ))}
        </div>
        <Verdict text={`Avg ${timeToFirstHard.avgDaysBetweenMilestones}d between rating milestones.`} />
      </ACard>

      {/* 17. Rating Gain Efficiency */}
      <ACard title="Rating Gain Efficiency" num={ratingGainEfficiency.overallEfficiency > 0 ? `+${ratingGainEfficiency.overallEfficiency}` : ratingGainEfficiency.overallEfficiency.toString()}
        sub="avg rating gain per solve" color={ratingGainEfficiency.overallEfficiency > 0 ? "var(--accent)" : "var(--danger)"}>
        {ratingGainEfficiency.points.length >= 3 && (
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={ratingGainEfficiency.points.slice(-18)} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} tickFormatter={(v) => v.slice(5)} interval={2} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 9, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" />
              <Line type="monotone" dataKey="efficiency" stroke="var(--accent)" strokeWidth={2} dot={false} name="rating/solve" />
            </LineChart>
          </ResponsiveContainer>
        )}
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Best month</span><span className="adv-stat-val" style={{ color: "var(--accent)" }}>{ratingGainEfficiency.peakMonth}</span></div>
          <div><span className="adv-stat-label">Trend</span><span className="adv-stat-val"
            style={{ color: ratingGainEfficiency.trend === "improving" ? "var(--accent)" : ratingGainEfficiency.trend === "declining" ? "var(--danger)" : "var(--muted)" }}>
            {ratingGainEfficiency.trend}
          </span></div>
        </div>
      </ACard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// CATEGORY 5: Weak Points
// ════════════════════════════════════════════════════════════════════════════

function Cat5Weak({ d }: { d: AdvancedAnalysis }) {
  const { deadZone, contestQuality, falseMastery, trapTags } = d;

  return (
    <div className="adv-cat-grid">
      {/* 6. Dead Zone */}
      <ACard title="Dead Zone Rating Band"
        num={deadZone.deadZone?.band ?? "—"}
        sub={deadZone.deadZone ? `${deadZone.deadZone.attemptsPerSolve} attempts/solve · ${deadZone.deadZone.successRate}% success` : ""}
        color="var(--danger)">
        {deadZone.bands.length > 0 && (
          <ResponsiveContainer width="100%" height={100}>
            <BarChart data={deadZone.bands} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="band" tick={{ fill: "var(--muted)", fontSize: 8, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 8, fontFamily: "var(--font-mono)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="attemptsPerSolve" name="attempts/solve" radius={[2,2,0,0]}>
                {deadZone.bands.map((b, i) => (
                  <Cell key={i} fill={b.band === deadZone.deadZone?.band ? "var(--danger)" : "var(--accent2)"} fillOpacity={b.band === deadZone.deadZone?.band ? 0.9 : 0.45} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <Verdict text={deadZone.verdict} />
      </ACard>

      {/* 11. Contest Quality */}
      <ACard title="Contest Quality Score" num={contestQuality.avgScore} sub="avg quality score (0–100)"
        color={contestQuality.avgScore >= 60 ? "var(--accent)" : contestQuality.avgScore >= 40 ? "#fbbf24" : "var(--danger)"}>
        <div className="adv-row-stats">
          <div><span className="adv-stat-label">Recent avg</span>
            <span className="adv-stat-val" style={{ color: contestQuality.recentAvgScore > contestQuality.avgScore ? "var(--accent)" : "var(--danger)" }}>
              {contestQuality.recentAvgScore}
            </span></div>
          <div><span className="adv-stat-label">Trend</span>
            <span className="adv-stat-val" style={{ color: contestQuality.trend === "improving" ? "var(--accent)" : contestQuality.trend === "declining" ? "var(--danger)" : "var(--muted)" }}>
              {contestQuality.trend}
            </span>
          </div>
        </div>
        {contestQuality.entries.length >= 4 && (
          <ResponsiveContainer width="100%" height={80}>
            <LineChart data={contestQuality.entries.slice(-20)} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <XAxis dataKey="name" hide />
              <YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 9 }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} />
              <ReferenceLine y={50} stroke="rgba(255,255,255,0.1)" />
              <Line type="monotone" dataKey="score" name="score" stroke="var(--accent)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </ACard>

      {/* 12. False Mastery */}
      <ACard title="False Mastery Detector"
        num={falseMastery.tags.length > 0 ? falseMastery.tags.length : "✓"}
        sub={falseMastery.tags.length > 0 ? "topics with false mastery" : "No false mastery found"}
        color={falseMastery.tags.length > 0 ? "var(--danger)" : "var(--accent)"}>
        {falseMastery.tags.slice(0, 4).map((t, i) => (
          <div key={i} className="adv-false-mastery-row">
            <span className="adv-list-name">{t.tag}</span>
            <div className="adv-false-mastery-bars">
              <div>
                <span className="adv-stat-label" style={{ fontSize: "0.6rem" }}>Easy {t.lowDiffSolves}</span>
                <MiniBar pct={t.lowSuccessRate} color="var(--accent)" />
              </div>
              <div>
                <span className="adv-stat-label" style={{ fontSize: "0.6rem" }}>Hard {t.highDiffSolves}</span>
                <MiniBar pct={t.highSuccessRate} color="var(--danger)" />
              </div>
            </div>
            <span className="adv-list-badge" style={{ color: "var(--danger)" }}>Δ{t.gap}%</span>
          </div>
        ))}
        <Verdict text={falseMastery.verdict} />
      </ACard>

      {/* 16. Trap Tags */}
      <ACard title="Multi-Attempt Trap Tags" sub="tags that bait repeated wrong submissions">
        {trapTags.length > 0 ? (
          <>
            {trapTags.slice(0, 6).map((t, i) => (
              <div key={i} className="adv-list-row">
                <span className="adv-list-name">{t.tag}</span>
                <span className="adv-list-badge" style={{ color: t.trapRatio >= 3 ? "var(--danger)" : "#fbbf24" }}>
                  {t.trapRatio}× trap ratio
                </span>
              </div>
            ))}
            <Verdict text={`${trapTags[0]?.tag} is your #1 trap tag — ${trapTags[0]?.totalAttempts} attempts for ${trapTags[0]?.totalSolved} solves.`} />
          </>
        ) : (
          <Verdict text="No significant trap tags detected — good attempt discipline." />
        )}
      </ACard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Main export
// ════════════════════════════════════════════════════════════════════════════

const CATEGORIES = [
  { id: "cat-learning",   title: "Learning & Retention",  sub: "do you actually learn from failures?",            icon: "↺", comp: Cat1Learning },
  { id: "cat-mental",     title: "Mental Game",           sub: "tilt, choke, clutch & missed opportunities",      icon: "◬", comp: Cat2Mental   },
  { id: "cat-speed",      title: "Speed & Execution",     sub: "how you operate under contest pressure",          icon: "▷", comp: Cat3Speed    },
  { id: "cat-progress",   title: "Progress & Efficiency", sub: "are you improving or just grinding?",             icon: "↑", comp: Cat4Progress },
  { id: "cat-weakpoints", title: "Weak Points",           sub: "dead zones, traps & false mastery",               icon: "⊗", comp: Cat5Weak     },
] as const;

interface Props { analysis: AdvancedAnalysis; }

export default function AdvancedAnalysisPanel({ analysis }: Props) {
  return (
    <div className="adv-wrapper">
      {CATEGORIES.map(({ id, title, sub, icon, comp: Comp }) => (
        <section key={id} id={id} className="adv-category">
          <div className="adv-cat-header">
            <span className="adv-cat-icon">{icon}</span>
            <div>
              <div className="adv-cat-title">{title}</div>
              <div className="adv-cat-sub">{sub}</div>
            </div>
          </div>
          <Comp d={analysis} />
        </section>
      ))}
    </div>
  );
}
