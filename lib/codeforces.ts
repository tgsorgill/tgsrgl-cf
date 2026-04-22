// lib/codeforces.ts
// Thin wrappers around the public Codeforces REST API.
// All fetches run server-side (inside Next.js API routes).

import type { CFUser, CFRatingChange, CFSubmission } from "@/types";

const CF_BASE = "https://codeforces.com/api";

/** Generic fetch helper – throws on CF API errors */
async function cfFetch<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${CF_BASE}${endpoint}`, {
    next: { revalidate: 300 }, // cache for 5 min (Next.js extended fetch)
  });

  if (!res.ok) {
    throw new Error(`Codeforces API HTTP ${res.status}: ${endpoint}`);
  }

  const json = await res.json();

  if (json.status !== "OK") {
    throw new Error(`Codeforces API error: ${json.comment ?? "unknown"}`);
  }

  return json.result as T;
}

/** Fetch basic profile info for one handle */
export async function fetchUser(handle: string): Promise<CFUser> {
  const users = await cfFetch<CFUser[]>(`/user.info?handles=${handle}`);
  return users[0];
}

/** Full rating history (every rated contest the user participated in) */
export async function fetchRatingHistory(
  handle: string
): Promise<CFRatingChange[]> {
  return cfFetch<CFRatingChange[]>(`/user.rating?handle=${handle}`);
}

/**
 * All submissions for the user.
 * The CF API returns up to 10 000 by default; pass count to override.
 */
export async function fetchSubmissions(
  handle: string,
  count = 10_000
): Promise<CFSubmission[]> {
  return cfFetch<CFSubmission[]>(
    `/user.status?handle=${handle}&from=1&count=${count}`
  );
}
