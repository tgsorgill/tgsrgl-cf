"use client";
// components/Nav.tsx
// Minimal top navigation shared across all pages.

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/",          label: "Dashboard" },
  { href: "/analysis",  label: "Analysis"  },
  { href: "/contests",  label: "Contests"  },
];

export default function Nav() {
  const path = usePathname();

  return (
    <nav className="nav">
      <div className="nav-inner">
        <span className="nav-brand">
          <span className="nav-brand-accent">&gt;_</span> tgsrgl
        </span>
        <div className="nav-links">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`nav-link ${path === href ? "nav-link-active" : ""}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
