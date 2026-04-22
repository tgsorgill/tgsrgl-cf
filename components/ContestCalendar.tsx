"use client";
// components/ContestCalendar.tsx
// Monthly calendar showing three kinds of contest events:
//   ● Upcoming  (cyan)   — future contests
//   ● Participated (green/red) — contests the user entered
//   ● Skipped  (grey)   — past contests the user did NOT enter
//
// All day keys computed in GMT+8. Clicking any day opens a rich detail modal.

import { useState, useMemo } from "react";
import type { UpcomingContest, ContestEntry, PastContest } from "@/types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS   = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function durationLabel(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function dayKeyGMT8(unixSec: number): string {
  const d  = new Date((unixSec + 8 * 3600) * 1000);
  const y  = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dy = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${dy}`;
}

function fmtGMT8(unixSec: number): string {
  const d = new Date((unixSec + 8 * 3600) * 1000);
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()} ${hh}:${mm} GMT+8`;
}

function relativeLabel(unixSec: number): { label: string; soon: boolean } {
  const diffMin = Math.round((unixSec * 1000 - Date.now()) / 60000);
  if (diffMin > 0) {
    const soon = diffMin <= 1440;
    if (diffMin < 60)   return { label: `in ${diffMin}m`,                    soon };
    if (diffMin < 1440) return { label: `in ${Math.round(diffMin / 60)}h`,   soon };
    return                     { label: `in ${Math.round(diffMin / 1440)}d`, soon };
  }
  const ago = -diffMin;
  if (ago < 60)   return { label: `${ago}m ago`,                    soon: false };
  if (ago < 1440) return { label: `${Math.round(ago / 60)}h ago`,   soon: false };
  return                  { label: `${Math.round(ago / 1440)}d ago`, soon: false };
}

function deltaColor(d: number): string {
  return d > 0 ? "#4ade80" : d < 0 ? "#f87171" : "#5a7a8a";
}

// ── Unified event type ────────────────────────────────────────────────────────

type CalEvent =
  | { kind: "upcoming";     data: UpcomingContest }
  | { kind: "participated"; data: ContestEntry    }
  | { kind: "skipped";      data: PastContest     };

// ── Detail sub-components ─────────────────────────────────────────────────────

function UpcomingDetail({ c }: { c: UpcomingContest }) {
  const { label, soon } = relativeLabel(c.startTimeSeconds);
  // Direct contest link if starting soon, otherwise browse page
  const href = soon
    ? `https://codeforces.com/contest/${c.id}`
    : "https://codeforces.com/contests";

  return (
    <div className="cal-detail-entry">
      <span className="cal-detail-kind cal-kind-upcoming">▶ Upcoming</span>
      <div className="cal-detail-name">
        <a href={href} target="_blank" rel="noopener noreferrer">{c.name}</a>
      </div>
      <dl className="cal-detail-grid">
        <dt>Start time</dt><dd>{fmtGMT8(c.startTimeSeconds)}</dd>
        <dt>Duration</dt>  <dd>{durationLabel(c.durationSeconds)}</dd>
        <dt>Countdown</dt>
        <dd style={{ color: soon ? "var(--accent)" : "var(--muted)", fontWeight: 600 }}>{label}</dd>
        <dt>Type</dt>      <dd>{c.type}</dd>
        <dt>Link</dt>
        <dd>
          <a href={href} target="_blank" rel="noopener noreferrer" className="cal-detail-link">
            {soon ? `codeforces.com/contest/${c.id}` : "codeforces.com/contests"}
          </a>
        </dd>
      </dl>
      <div className="cal-detail-actions">
        <a href={href} target="_blank" rel="noopener noreferrer"
           className="cal-action-btn cal-action-upcoming">
          {soon ? "Open Contest →" : "Browse Contests →"}
        </a>
      </div>
    </div>
  );
}

function ParticipatedDetail({ c }: { c: ContestEntry }) {
  const href   = `https://codeforces.com/contest/${c.contestId}`;
  const mySubs = `https://codeforces.com/contest/${c.contestId}/my`;

  return (
    <div className="cal-detail-entry">
      <span className="cal-detail-kind cal-kind-past">✓ Participated</span>
      <div className="cal-detail-name">
        <a href={href} target="_blank" rel="noopener noreferrer">{c.contestName}</a>
      </div>
      <dl className="cal-detail-grid">
        <dt>Date</dt>   <dd>{c.date}</dd>
        <dt>Rank</dt>   <dd>#{c.rank}</dd>
        <dt>Rating</dt> <dd>{c.oldRating} → <strong style={{ color: "#fff" }}>{c.newRating}</strong></dd>
        <dt>Change</dt>
        <dd style={{ color: deltaColor(c.ratingChange), fontWeight: 700 }}>
          {c.ratingChange > 0 ? "+" : ""}{c.ratingChange}
        </dd>
        <dt>Trend</dt>
        <dd style={{ color: c.trend === "improving" ? "#4ade80" : c.trend === "declining" ? "#f87171" : "#5a7a8a" }}>
          {c.trend === "improving" ? "▲ Improving" : c.trend === "declining" ? "▼ Declining" : "→ Stable"}
        </dd>
        <dt>Link</dt>
        <dd>
          <a href={href} target="_blank" rel="noopener noreferrer" className="cal-detail-link">
            codeforces.com/contest/{c.contestId}
          </a>
        </dd>
      </dl>
      <div className="cal-detail-actions">
        <a href={href}   target="_blank" rel="noopener noreferrer" className="cal-action-btn cal-action-past">View Results →</a>
        <a href={mySubs} target="_blank" rel="noopener noreferrer" className="cal-action-btn cal-action-subtle">My Submissions →</a>
      </div>
    </div>
  );
}

function SkippedDetail({ c }: { c: PastContest }) {
  const href = `https://codeforces.com/contest/${c.id}`;
  return (
    <div className="cal-detail-entry">
      <span className="cal-detail-kind cal-kind-skipped">✗ Not Entered</span>
      <div className="cal-detail-name">
        <a href={href} target="_blank" rel="noopener noreferrer">{c.name}</a>
      </div>
      <dl className="cal-detail-grid">
        <dt>Date</dt>     <dd>{c.date}</dd>
        <dt>Duration</dt> <dd>{durationLabel(c.durationSeconds)}</dd>
        <dt>Type</dt>     <dd>{c.type}</dd>
        <dt>Link</dt>
        <dd>
          <a href={href} target="_blank" rel="noopener noreferrer" className="cal-detail-link">
            codeforces.com/contest/{c.id}
          </a>
        </dd>
      </dl>
      <div className="cal-detail-actions">
        <a href={href} target="_blank" rel="noopener noreferrer"
           className="cal-action-btn cal-action-subtle">View Contest →</a>
      </div>
    </div>
  );
}

function DetailModal({ events, onClose }: { events: CalEvent[]; onClose: () => void }) {
  // Order: upcoming → participated → skipped
  const sorted = [...events].sort((a, b) => {
    const order = { upcoming: 0, participated: 1, skipped: 2 };
    return order[a.kind] - order[b.kind];
  });
  return (
    <div className="cal-detail-overlay" onClick={onClose}>
      <div className="cal-detail-box" onClick={(e) => e.stopPropagation()}>
        <button className="cal-detail-close" onClick={onClose}>✕</button>
        <div className="cal-detail-scroll">
          {sorted.map((ev, i) =>
            ev.kind === "upcoming"     ? <UpcomingDetail     key={i} c={ev.data} /> :
            ev.kind === "participated" ? <ParticipatedDetail key={i} c={ev.data} /> :
                                        <SkippedDetail       key={i} c={ev.data} />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Day cell pills ────────────────────────────────────────────────────────────

function EventPill({ ev, onClick }: { ev: CalEvent; onClick: () => void }) {
  if (ev.kind === "upcoming") {
    return (
      <button className="cal-pill cal-pill-upcoming" onClick={onClick} title={ev.data.name}>
        <span className="cal-pill-dot" style={{ background: "var(--accent2)" }} />
        <span className="cal-pill-name">{ev.data.name}</span>
      </button>
    );
  }
  if (ev.kind === "participated") {
    const color = deltaColor(ev.data.ratingChange);
    return (
      <button className="cal-pill cal-pill-past" onClick={onClick} title={ev.data.contestName}>
        <span className="cal-pill-dot" style={{ background: color }} />
        <span className="cal-pill-name">{ev.data.contestName}</span>
      </button>
    );
  }
  // skipped
  return (
    <button className="cal-pill cal-pill-skipped" onClick={onClick} title={ev.data.name}>
      <span className="cal-pill-dot" style={{ background: "var(--muted)" }} />
      <span className="cal-pill-name">{ev.data.name}</span>
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

interface Props {
  upcoming:      UpcomingContest[];
  participated:  ContestEntry[];
  pastContests?: PastContest[];  // all CF rounds — optional so existing code compiles
}

export default function ContestCalendar({ upcoming, participated, pastContests = [] }: Props) {
  const today = new Date();
  const [viewYear,  setViewYear]  = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selected,  setSelected]  = useState<string | null>(null);

  // Build a set of participated contest IDs for O(1) lookup
  const participatedIds = useMemo(
    () => new Set(participated.map((c) => c.contestId)),
    [participated]
  );

  // Unified day-map in GMT+8
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    const add = (key: string, ev: CalEvent) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    };

    for (const c of upcoming)    add(dayKeyGMT8(c.startTimeSeconds), { kind: "upcoming",     data: c });
    for (const c of participated) add(dayKeyGMT8(c.startTimeSeconds), { kind: "participated", data: c });

    // Only add past contests that the user did NOT participate in
    for (const c of pastContests) {
      if (!participatedIds.has(c.id)) {
        add(dayKeyGMT8(c.startTimeSeconds), { kind: "skipped", data: c });
      }
    }

    return map;
  }, [upcoming, participated, pastContests, participatedIds]);

  const calendarDays = useMemo<(number | null)[]>(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const last  = new Date(viewYear, viewMonth + 1, 0);
    const pad   = first.getDay();
    const rows  = Math.ceil((pad + last.getDate()) / 7);
    const cells: (number | null)[] = [];
    for (let i = 0; i < pad; i++) cells.push(null);
    for (let d = 1; d <= last.getDate(); d++) cells.push(d);
    while (cells.length < rows * 7) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  function navigate(delta: number) {
    let m = viewMonth + delta, y = viewYear;
    if (m < 0)  { m = 11; y--; }
    if (m > 11) { m = 0;  y++; }
    setViewMonth(m); setViewYear(y); setSelected(null);
  }

  function cellKey(day: number) {
    return `${viewYear}-${String(viewMonth + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
  }

  const todayKey       = dayKeyGMT8(Date.now() / 1000);
  const selectedEvents = selected ? (eventsByDay.get(selected) ?? []) : [];

  return (
    <div className="cal-wrapper">
      <div className="cal-nav">
        <button className="cal-nav-btn" onClick={() => navigate(-1)}>‹</button>
        <span className="cal-month-label">{MONTHS[viewMonth]} {viewYear}</span>
        <button className="cal-nav-btn" onClick={() => navigate(1)}>›</button>
      </div>

      <div className="cal-grid">
        {WEEKDAYS.map((w) => <div key={w} className="cal-weekday">{w}</div>)}

        {calendarDays.map((day, i) => {
          if (day === null) return <div key={`p${i}`} className="cal-cell cal-cell-empty" />;

          const key    = cellKey(day);
          const events = eventsByDay.get(key) ?? [];
          const hasUp  = events.some((e) => e.kind === "upcoming");
          const hasPart = events.some((e) => e.kind === "participated");
          const hasSkip = events.some((e) => e.kind === "skipped");

          return (
            <div
              key={key}
              className={[
                "cal-cell",
                key === todayKey ? "cal-cell-today"    : "",
                hasUp            ? "cal-cell-contest"  : "",
                hasPart && !hasUp ? "cal-cell-past"    : "",
                hasSkip && !hasPart && !hasUp ? "cal-cell-skipped" : "",
                key === selected ? "cal-cell-selected" : "",
                events.length    ? "cal-cell-clickable": "",
              ].filter(Boolean).join(" ")}
              onClick={() => events.length ? setSelected(key === selected ? null : key) : undefined}
            >
              <span className="cal-day-num">{day}</span>
              {events.slice(0, 2).map((ev, j) => (
                <EventPill key={j} ev={ev} onClick={() => setSelected(key)} />
              ))}
              {events.length > 2 && (
                <button className="cal-multi-badge" onClick={() => setSelected(key)}>
                  +{events.length - 2} more
                </button>
              )}
            </div>
          );
        })}
      </div>

      {selected && selectedEvents.length > 0 && (
        <DetailModal events={selectedEvents} onClose={() => setSelected(null)} />
      )}

      <div className="cal-legend">
        <span className="cal-legend-dot cal-legend-today" />    Today
        <span className="cal-legend-dot cal-legend-upcoming" style={{ marginLeft: "1rem" }} /> Upcoming
        <span className="cal-legend-dot cal-legend-past"     style={{ marginLeft: "1rem" }} /> Participated
        <span className="cal-legend-dot cal-legend-skipped"  style={{ marginLeft: "1rem" }} /> Not Entered
      </div>
    </div>
  );
}
