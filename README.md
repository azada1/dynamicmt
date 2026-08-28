# DynamicMT

FanDuel NFL daily fantasy projection and lineup-building tool. Pulls historical
player stats, computes weekly fantasy point projections, and generates
salary-cap-legal optimal lineups for FanDuel's classic NFL contests.

## Stack

- **Backend**: Node.js, Express, TypeScript, Prisma, PostgreSQL
- **Frontend**: React, TypeScript, Vite
- Monorepo managed with npm workspaces (`backend/`, `frontend/`)

## How it works

1. **Stat ingestion** — pulls public, no-API-key weekly player stats from
   [nflverse](https://github.com/nflverse/nflverse-data) into `Player`,
   `Team`, and `PlayerWeekStat`.
2. **Projections** — a recency-weighted average of each player's last 6 games
   of fantasy points (`backend/src/services/projectionEngine.ts`), stored in
   `Projection`. This is a simple baseline model — swap in a better one by
   changing that one file.
3. **Salaries** — FanDuel does not expose a public salary API, so salaries
   come from the CSV you export from a FanDuel contest ("Export to CSV" on
   the players list). Upload it via the Player Pool page or
   `POST /api/salaries/upload`; rows are matched to existing players by name
   (new players — mainly DEF, which isn't in the nflverse feed — are created
   from the CSV).
4. **Lineup optimizer** — an integer linear program
   (`backend/src/services/lineupOptimizer.ts`, via `javascript-lp-solver`)
   that maximizes total projected points subject to FanDuel classic NFL
   rules: QB/RB/RB/WR/WR/WR/TE/FLEX/DEF, $60,000 salary cap, max 4 players
   per real-world team. Supports locking players in and excluding players
   from the pool before solving.

## Setup

### Prerequisites

- Node.js 20+
- PostgreSQL running locally (or update `DATABASE_URL`)

### Install

```bash
npm install
```

### Backend

```bash
cd backend
cp .env.example .env   # edit DATABASE_URL if needed
npx prisma migrate dev
npm run dev             # http://localhost:4000
```

### Frontend

```bash
cd frontend
npm run dev              # http://localhost:5173, proxies /api to :4000
```

### Loading data for a slate

```bash
# 1. Pull historical stats for a season (needed before projections can compute)
npm run ingest --workspace backend -- 2024

# 2. Upload that week's FanDuel salary CSV via the Player Pool page,
#    or: curl -F file=@salaries.csv -F season=2024 -F week=1 http://localhost:4000/api/salaries/upload

# 3. Compute projections for the slate
npm run project --workspace backend -- 2024 1
```

Then open the Lineup Builder page, generate a lineup, and save it.

### Smoke test

`npm run smoke-test --workspace backend` seeds a small synthetic slate and
runs the full pipeline (salary import → projections → optimizer) without
needing network access — useful for verifying the install and for CI
environments where nflverse's GitHub-hosted CSVs aren't reachable.

## Known limitations

- **DEF projections** are a flat fallback (no defensive stats are in the
  nflverse `player_stats` feed used here); everything else is data-driven.
- **Player name matching** between nflverse and FanDuel's export is done by
  exact/normalized name match, not a stable ID — mismatches are possible for
  unusual name formats and should be spot-checked after an upload.
- The projection model is intentionally simple (weighted recent-game
  average). It's a reasonable baseline, not a finished model.
