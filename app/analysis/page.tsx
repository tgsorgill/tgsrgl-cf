"use client";
// app/analysis/page.tsx
// Deep Analysis page with sticky section navigator.
// Existing sections: Reality Check, Focus Roadmap, Behavioral, Struggle, Self-Discovery
// New sections (20 analyses in 5 categories): Learning, Mental Game, Speed, Progress, Weak Points

import { useEffect, useState } from "react";
import type { PlatformData, TruthItem, FocusItem } from "@/types";
import Nav from "@/components/Nav";
import AnalysisSectionNav from "@/components/AnalysisSectionNav";
import BehaviorPanel from "@/components/BehaviorPanel";
import StrugglePanel from "@/components/StrugglePanel";
import SelfDiscoveryPanel from "@/components/SelfDiscoveryPanel";
import AdvancedAnalysisPanel from "@/components/AdvancedAnalysisPanel";

// ── Loading ───────────────────────────────────────────────────────────────────
function Loading() {
  return (
    <div className="loading-screen">
      <div className="spinner" />
      <span className="loading-text">Running analysis — this may take a moment…</span>
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────
function Panel({ id, title, sub, children }: { id?: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div id={id} className="panel" style={{ marginTop: "1rem", scrollMarginTop: "110px" }}>
      <div className="panel-header">
        <span className="panel-title">{title}</span>
        {sub && <span className="panel-sub">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Harsh Truths ──────────────────────────────────────────────────────────────

const SEVERITY_STYLES: Record<TruthItem["severity"], { border: string; bg: string; badge: string }> = {
  critical: { border: "rgba(248,113,113,0.35)", bg: "rgba(248,113,113,0.06)", badge: "#f87171" },
  warning:  { border: "rgba(251,191,36,0.35)",  bg: "rgba(251,191,36,0.05)",  badge: "#fbbf24" },
  info:     { border: "rgba(74,240,142,0.25)",  bg: "rgba(74,240,142,0.04)",  badge: "#4ade80" },
};
const SEVERITY_LABEL: Record<TruthItem["severity"], string> = {
  critical: "CRITICAL", warning: "WARNING", info: "GOOD",
};

function TruthCard({ item }: { item: TruthItem }) {
  const s = SEVERITY_STYLES[item.severity];
  return (
    <div className="truth-card" style={{ borderColor: s.border, background: s.bg }}>
      <div className="truth-card-header">
        <span className="truth-badge" style={{ color: s.badge, borderColor: s.badge + "55" }}>
          {SEVERITY_LABEL[item.severity]}
        </span>
        <span className="truth-title">{item.title}</span>
      </div>
      <p className="truth-detail">{item.detail}</p>
    </div>
  );
}

function HarshTruthsSection({ data }: { data: PlatformData }) {
  const { harshTruths } = data;
  if (!harshTruths) return null;
  const { positives, negatives, overallVerdict } = harshTruths;
  return (
    <div className="ht-wrapper">
      <div className="ht-verdict">
        <span className="ht-verdict-icon">◈</span>
        <span className="ht-verdict-text">{overallVerdict}</span>
      </div>
      <div className="ht-columns">
        <div className="ht-col">
          <div className="ht-col-header ht-col-neg">
            <span>▼ What You Are Doing Wrong</span>
            <span className="ht-col-count">{negatives.length}</span>
          </div>
          <div className="ht-card-list">
            {negatives.length > 0 ? negatives.map((item, i) => <TruthCard key={i} item={item} />)
              : <p className="ht-empty">No critical issues detected.</p>}
          </div>
        </div>
        <div className="ht-col">
          <div className="ht-col-header ht-col-pos">
            <span>▲ What You Are Doing Right</span>
            <span className="ht-col-count">{positives.length}</span>
          </div>
          <div className="ht-card-list">
            {positives.length > 0 ? positives.map((item, i) => <TruthCard key={i} item={item} />)
              : <p className="ht-empty">Keep solving to unlock positive signals.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Focus Roadmap ─────────────────────────────────────────────────────────────

const PRIORITY_STYLE: Record<FocusItem["priority"], { color: string; label: string }> = {
  critical: { color: "#f87171", label: "CRITICAL" },
  high:     { color: "#fbbf24", label: "HIGH"     },
  medium:   { color: "#60a5fa", label: "PREVIEW"  },
};

function FocusCard({ item }: { item: FocusItem }) {
  const p = PRIORITY_STYLE[item.priority];
  const pct = Math.min(100,
    item.solvedByUser + item.suggestedCount > 0
      ? Math.round((item.solvedByUser / (item.solvedByUser + item.suggestedCount)) * 100)
      : 0
  );
  return (
    <div className="focus-card" style={{ borderLeftColor: p.color }}>
      <div className="focus-card-top">
        <div className="focus-card-left">
          <span className="focus-priority-badge" style={{ color: p.color, borderColor: p.color + "55" }}>{p.label}</span>
          <span className="focus-topic">{item.topic}</span>
          <span className="focus-range">{item.targetRating}</span>
        </div>
        <div className="focus-card-right">
          <span className="focus-solved">{item.solvedByUser} solved</span>
          <span className="focus-goal">+{item.suggestedCount} more</span>
        </div>
      </div>
      <p className="focus-why">{item.why}</p>
      <div className="focus-bar-track">
        <div className="focus-bar-fill" style={{ width: `${pct}%`, background: p.color }} />
      </div>
      <div className="focus-bar-label">
        <span style={{ color: "var(--muted)", fontSize: "0.65rem", fontFamily: "var(--font-mono)" }}>{pct}% toward target</span>
        <a href={`https://codeforces.com/problemset?tags=${encodeURIComponent(item.cfTag)}&order=BY_RATING_ASC`}
          target="_blank" rel="noopener noreferrer" className="focus-practice-link">
          Practice on CF →
        </a>
      </div>
    </div>
  );
}

function FocusRoadmapSection({ data }: { data: PlatformData }) {
  const { focusRoadmap } = data;
  if (!focusRoadmap) return null;
  const critical = focusRoadmap.focusItems.filter((f) => f.priority === "critical");
  const high     = focusRoadmap.focusItems.filter((f) => f.priority === "high");
  const medium   = focusRoadmap.focusItems.filter((f) => f.priority === "medium");
  return (
    <div className="roadmap-wrapper">
      <div className="roadmap-bands">
        <div className="roadmap-band roadmap-band-current">
          <span className="roadmap-band-label">Current Band</span>
          <span className="roadmap-band-value">{focusRoadmap.currentBand}</span>
        </div>
        <div className="roadmap-arrow">→</div>
        <div className="roadmap-band roadmap-band-next">
          <span className="roadmap-band-label">Target</span>
          <span className="roadmap-band-value">{focusRoadmap.nextBand}</span>
        </div>
        <div className="roadmap-gap-label">~{focusRoadmap.estimatedGap} focused problems to bridge the gap</div>
      </div>
      {focusRoadmap.consolidate.length > 0 && (
        <div className="roadmap-consolidated">
          <span className="roadmap-consolidated-label">Already solid:</span>
          {focusRoadmap.consolidate.map((t) => <span key={t} className="roadmap-consolidated-tag">{t}</span>)}
        </div>
      )}
      {critical.length > 0 && (
        <div className="roadmap-group">
          <div className="roadmap-group-title" style={{ color: "#f87171" }}>Critical Gaps — Fix These First</div>
          {critical.map((item, i) => <FocusCard key={i} item={item} />)}
        </div>
      )}
      {high.length > 0 && (
        <div className="roadmap-group">
          <div className="roadmap-group-title" style={{ color: "#fbbf24" }}>High Priority — Under-consolidated</div>
          {high.map((item, i) => <FocusCard key={i} item={item} />)}
        </div>
      )}
      {medium.length > 0 && (
        <div className="roadmap-group">
          <div className="roadmap-group-title" style={{ color: "#60a5fa" }}>Next Band Preview — Start Early</div>
          {medium.map((item, i) => <FocusCard key={i} item={item} />)}
        </div>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function AnalysisPage() {
  const [data, setData]       = useState<PlatformData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/codeforces")
      .then((r) => r.json())
      .then((json) => {
        if (!json.ok) throw new Error(json.error ?? "API error");
        setData(json.data as PlatformData);
      })
      .catch((e) => setError(String(e.message)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Nav />
      {/* Sticky section navigator — rendered regardless of load state */}
      <AnalysisSectionNav />

      <div className="page-wrapper">
        <div className="analysis-header">
          <div>
            <h1 className="contests-title">Deep Analysis</h1>
            <p className="analysis-subtitle">
              Honest evaluation of your patterns, gaps, and 20 hidden behaviours. Times in GMT+8.
            </p>
          </div>
        </div>

        {loading && <Loading />}
        {error && (
          <div className="error-box"><strong>Failed to load analysis</strong><br />{error}</div>
        )}

        {data && (
          <>
            {/* ── Existing sections (with anchor IDs) ── */}
            <Panel id="reality-check" title="Reality Check" sub="what you're doing right and wrong">
              <HarshTruthsSection data={data} />
            </Panel>

            <Panel id="focus-roadmap" title="Focus Roadmap" sub="what to study now, at your current rating">
              <FocusRoadmapSection data={data} />
            </Panel>

            {data.behaviorInsights && (
              <Panel id="behavioral" title="Behavioral Patterns" sub="hidden patterns in your activity (GMT+8)">
                <BehaviorPanel insights={data.behaviorInsights} />
              </Panel>
            )}

            {data.struggleInsights && (
              <Panel id="struggle" title="Struggle Intelligence" sub="weakness map & hard-earned solves">
                <StrugglePanel insights={data.struggleInsights} />
              </Panel>
            )}

            {data.selfDiscovery && (
              <Panel id="self-discovery" title="Self-Discovery" sub="patterns you probably haven't noticed">
                <SelfDiscoveryPanel insights={data.selfDiscovery} />
              </Panel>
            )}

            {/* ── 20 advanced analyses in 5 category sections ── */}
            {data.advancedAnalysis && (
              <AdvancedAnalysisPanel analysis={data.advancedAnalysis} />
            )}
          </>
        )}
      </div>
    </>
  );
}
