# cf-dashboard

Personal competitive programming analytics dashboard for **tgsrgl** on Codeforces.
Built with Next.js 14 (App Router), Recharts, and the public Codeforces API.

---

## Project Structure

```
cf-dashboard/
├── app/
│   ├── layout.tsx               # Root layout + metadata
│   ├── page.tsx                 # Main dashboard (client component)
│   ├── globals.css              # Design tokens + all styles
│   └── api/
│       └── codeforces/
│           └── route.ts         # Server-side CF data aggregation endpoint
│
├── components/
│   ├── StatCard.tsx             # Single metric tile
│   ├── RatingChart.tsx          # Line chart – rating over time
│   ├── SolvedOverTimeChart.tsx  # Area chart – cumulative problems solved
│   ├── TagDistributionChart.tsx # Horizontal bar chart – tag distribution
│   └── InsightsPanel.tsx        # Text-based insight rows
│
├── lib/
│   ├── codeforces.ts            # Codeforces API fetch wrappers
│   └── dataProcessing.ts        # Pure functions: transforms raw → chart data
│
├── types/
│   └── index.ts                 # All shared TypeScript interfaces
│
├── package.json
├── tsconfig.json
└── next.config.mjs
```

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Open in browser
open http://localhost:3000
```

No environment variables or database setup required.
Data is fetched live from the Codeforces public API on each page load (cached 5 min by Next.js).

---

## Adding Another Platform (e.g. AtCoder)

1. **Add fetch utilities** in `lib/atcoder.ts` (mirror `lib/codeforces.ts`)
2. **Add a new API route** at `app/api/atcoder/route.ts`
3. **Return a `PlatformData` object** with `platform: "atcoder"` using the same
   `types/index.ts` interfaces (adapt raw data → `RatingPoint[]`, etc.)
4. **On the frontend** (`app/page.tsx`), fetch both API routes in parallel and
   render a second column or tab per platform.

All chart components and `dataProcessing.ts` utilities are platform-agnostic —
they consume the normalised `PlatformData` shape, not raw CF types.

---

## Tech Stack

| Concern       | Choice                        |
|---------------|-------------------------------|
| Framework     | Next.js 14 (App Router)       |
| Charts        | Recharts                      |
| Date handling | date-fns                      |
| Styling       | Plain CSS (CSS variables)     |
| Data source   | Codeforces REST API (public)  |
| Persistence   | None (in-memory, 5 min cache) |
