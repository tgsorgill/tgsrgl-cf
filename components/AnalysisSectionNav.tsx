"use client";
// components/AnalysisSectionNav.tsx
// Sticky horizontal nav bar listing all analysis sections.
// Uses IntersectionObserver to highlight the currently visible section.

import { useEffect, useRef, useState } from "react";

export interface SectionDef {
  id: string;
  label: string;
  icon: string;
  group?: "existing" | "advanced";
}

const SECTIONS: SectionDef[] = [
  // Existing sections
  { id: "reality-check",    label: "Reality Check",      icon: "◈", group: "existing" },
  { id: "focus-roadmap",    label: "Focus Roadmap",      icon: "⊕", group: "existing" },
  { id: "behavioral",       label: "Behavioral",         icon: "◐", group: "existing" },
  { id: "struggle",         label: "Struggle",           icon: "⚡", group: "existing" },
  { id: "self-discovery",   label: "Self-Discovery",     icon: "◎", group: "existing" },
  // Advanced sections
  { id: "cat-learning",     label: "Learning",           icon: "↺", group: "advanced"  },
  { id: "cat-mental",       label: "Mental Game",        icon: "◬", group: "advanced"  },
  { id: "cat-speed",        label: "Speed & Exec",       icon: "▷", group: "advanced"  },
  { id: "cat-progress",     label: "Progress",           icon: "↑", group: "advanced"  },
  { id: "cat-weakpoints",   label: "Weak Points",        icon: "⊗", group: "advanced"  },
];

export default function AnalysisSectionNav() {
  const [active, setActive] = useState<string>("");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const visible = new Map<string, number>(); // id → intersectionRatio

    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;

      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            visible.set(id, entry.intersectionRatio);
          }
          // Highlight the most-visible section
          let best = "", bestRatio = -1;
          for (const [sid, ratio] of visible) {
            if (ratio > bestRatio) { bestRatio = ratio; best = sid; }
          }
          if (bestRatio > 0) setActive(best);
        },
        { threshold: [0, 0.1, 0.25, 0.5] }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, []);

  function scrollTo(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 110;
    window.scrollTo({ top, behavior: "smooth" });
  }

  return (
    <div className="asn-wrapper" ref={navRef}>
      <div className="asn-scroll">
        {SECTIONS.map(({ id, label, icon, group }) => (
          <button
            key={id}
            className={`asn-btn ${active === id ? "asn-btn-active" : ""} ${group === "advanced" ? "asn-btn-advanced" : ""}`}
            onClick={() => scrollTo(id)}
          >
            <span className="asn-icon">{icon}</span>
            <span className="asn-label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
