# KitePulse

> A public metrics dashboard for Kite Mainnet — the pulse of the on-chain agentic economy.

## Overview

KitePulse is a read-only Next.js dashboard that visualizes activity on Kite Mainnet: transfers, bridge flows, staking, agent and service leaderboards, and a live event feed. It reads from a KiteIndex GraphQL endpoint and falls back to direct chain queries (via viem) for individual transaction details. It has no database, authentication, or write-side functionality of its own — it is purely a presentation layer over an external indexer.

## Features

- Live activity feed of recent transfers (client-side polling).
- Headline 24h aggregate metrics (transaction count, volume, active agents, active services) with deltas vs. the prior 24h and 24h sparklines.
- Historical trend charts (daily buckets) for the headline metrics.
- Agent leaderboard, sortable by spend or transaction count, over a 24h or 7d window.
- Service leaderboard, sortable by revenue or unique payers, over a 24h or 7d window.
- Per-agent and per-service profile pages with recent transfers and top payers.
- Bridge activity view (inbound/outbound transfers between Avalanche and Kite).
- Staking view with validator and delegator registrations.
- Transaction detail pages that merge indexer data with an on-chain (viem) fallback.
- Global search with input-type detection (address vs. transaction hash).
- A read-only JSON API under `/api/v1/*`.
- Open Graph images for shareable links; dark mode by default with a light-mode toggle.

See [Status](#status) for which of these are exact vs. approximate.

## Tech stack

- Next.js 16 (App Router) with React 19 and TypeScript
- Tailwind CSS v4 and shadcn/ui (Base UI primitives)
- Recharts (sparklines and time-series charts)
- viem (chain client for transaction-detail fallback)
- next-themes (theme switching), lucide-react (icons)
- Data source: a KiteIndex GraphQL endpoint (external)

## Getting started

### Prerequisites

- Node.js 18.18+ (Next.js 16 / React 19)
- npm (a `package-lock.json` is committed)
- Access to a KiteIndex GraphQL endpoint for live data (optional in development — see Configuration)

### Installation

```bash
npm install
```

### Configuration

Environment variables read by the application:

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_KITEINDEX_URL` | Recommended | URL of the KiteIndex GraphQL endpoint the dashboard queries. If unset in production, indexer-backed views render empty (queries return empty results rather than erroring). In development (`NODE_ENV=development`) it defaults to `http://localhost:42069/graphql/public`. |

There is no `.env.example` in the repo. Create a `.env.local` if you need to override the endpoint:

```bash
echo 'NEXT_PUBLIC_KITEINDEX_URL=https://your-kiteindex-host/graphql/public' > .env.local
```

The Kite chain RPC used for the transaction-detail fallback is currently hard-coded (`lib/kite-chain.ts`, chain ID `2366`) and is not configurable via an environment variable.

### Running

```bash
npm run dev     # start the dev server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # run ESLint
```

## Usage

### Pages

| Route | Purpose |
|---|---|
| `/` | Home: live feed, headline metrics with sparklines, historical trends |
| `/agents` | Agent leaderboard (sort by spend or tx count) |
| `/agents/[id]` | Single agent profile |
| `/services` | Service leaderboard (sort by revenue or unique payers) |
| `/services/[address]` | Single service profile with top payers |
| `/bridges` | Bridge transfers between Avalanche and Kite |
| `/staking` | Validators and delegators |
| `/tx/[hash]` | Transaction detail (indexer data plus viem fallback) |
| `/compare`, `/compare/agents`, `/compare/services` | Side-by-side comparison views |
| `/about` | What KitePulse is, links, and FAQ |

### JSON API

Read-only endpoints returning JSON (with caching and limit guards):

| Endpoint | Notes |
|---|---|
| `GET /api/v1/transfers` | Recent transfers and 24h aggregates (`limit` ≤ 100) |
| `GET /api/v1/agents` | Agent leaderboard, or a single agent via `?address=` (`window`, `sort`, `limit`) |
| `GET /api/v1/services` | Service leaderboard, or a single service via `?address=` |
| `GET /api/v1/bridges` | Bridge activity (`window`, `limit` ≤ 500) |
| `GET /api/v1/staking` | Validators and/or delegators (`type`, `limit` ≤ 500) |
| `GET /api/v1/tx?hash=` | Transaction detail for a `0x` hash |
| `GET /api/hourly?metric=` | Hourly buckets for a metric (sparkline data) |
| `GET /api/transfers?limit=` | Recent transfers (used by the live feed) |

## Project structure

```
app/            Next.js App Router routes (pages, API routes, OG images)
components/     UI components (home widgets, layout, shadcn/ui primitives)
lib/            Data layer: KiteIndex GraphQL client, queries, chain client, registry
public/         Static assets and registry.json (service-name registry)
```

## Status

Preview / personal project. The dashboard builds and runs, and renders live data when pointed at a populated KiteIndex endpoint. Honest caveats:

- **Aggregates and leaderboards are approximate.** Metrics such as 24h volume, active counts, hourly/daily buckets, and the agent/service leaderboards are computed client-side from a single capped page of transfer events (e.g. up to 1,000 events for 24h aggregates, up to 5,000 for leaderboards and daily charts). For high-volume windows these figures undercount and the leaderboard rankings are best-effort, not exact.
- **Single RPC endpoint.** The transaction-detail fallback uses one hard-coded Kite RPC URL with no retry or multi-region transport.
- **Service-name registry is empty.** `public/registry.json` ships with no entries, so services display as raw addresses until entries are added.
- **No automated tests.** There is no test suite in the repo.
- **Graceful degradation.** If the indexer is unreachable or unconfigured, queries return empty data and the UI shows empty states rather than errors.

## License

No license specified. (No `LICENSE` file is present in the repository.)
