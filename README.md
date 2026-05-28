# KitePulse

> Real-time public dashboard for Kite Mainnet — the pulse of the agentic economy.

[GitHub](https://github.com/gnanam1990/kitepulse) · Powered by [KiteIndex](https://github.com/gnanam1990/kiteindex)

---

## Deployment

- **Production:** https://kitepulse.vercel.app
- **Host:** Vercel (`kitepulse`)
- **Status:** production build verified; live metrics require a public KiteIndex GraphQL endpoint via `NEXT_PUBLIC_KITEINDEX_URL`. Production no longer falls back to localhost.
- **Last verified:** 2026-05-23

## What this is

KitePulse is a real-time public dashboard showing every transaction, transfer, bridge, and staking event on Kite Mainnet — with leaderboards, agent rankings, and a live activity feed.

If Etherscan is the explorer for Ethereum, KitePulse is the explorer-plus-pulse-of-life for Kite's agentic economy. Etherscan answers "what's in this block?" KitePulse answers "what's the network doing right now, and who matters on it?"

## Features

- Real-time activity feed (auto-refreshes every 5 seconds)
- 4 live aggregate metrics (transactions, volume, active agents, active services) with 24h trend sparklines
- Agent leaderboard sorted by spend or transaction count
- Service leaderboard sorted by revenue or unique payers
- Bridge flow visualization between Avalanche and Kite
- Validator + delegator stats with rankings
- Individual transaction, agent, and service detail pages
- Global search with smart input detection
- Dark mode default with light mode toggle
- Open Graph images for social sharing

## Architecture

```
┌──────────────────────────────────────┐
│  Browser (kitepulse.xyz)             │
│  - Next.js server components         │
│  - Client polling for live events    │
│  - Tailwind + shadcn UI              │
└──────────┬───────────────────────────┘
           │
           │ HTTP (GraphQL queries every 5–10s)
           │
           ▼
┌──────────────────────────────────────┐
│  KiteIndex (existing)                │
│  - /graphql/public — read endpoint   │
│  - Indexes: USDC.e, Lucid, Staking   │
│  - Postgres backend                  │
└──────────┬───────────────────────────┘
           │
           │ JSON-RPC (with retry transport)
           │
           ▼
┌──────────────────────────────────────┐
│  Kite Mainnet                        │
│  - Chain ID 2366                     │
│  - Public RPC, 4 regional endpoints  │
└──────────────────────────────────────┘
```

KitePulse is purely a frontend on top of KiteIndex's GraphQL endpoint. It does not have its own database, authentication, or write-side functionality. All read-only.

## Stack

- Next.js 15 (App Router)
- TypeScript + Tailwind + shadcn/ui
- Recharts (sparklines and time-series)
- viem (chain queries for tx details)
- KiteIndex (data source)

## Routes

| Route | Purpose |
|---|---|
| `/` | Home: hero with live counters, event feed, sparkline charts |
| `/agents` | Leaderboard of agents by activity and spend |
| `/agents/[id]` | Single agent profile with transaction history |
| `/services` | Leaderboard of top-earning services |
| `/services/[address]` | Single service profile with top payers |
| `/bridges` | Cross-chain flow visualization (Avalanche ↔ Kite) |
| `/staking` | Validator + delegator leaderboards |
| `/tx/[hash]` | Single transaction detail with viem fallback |
| `/about` | What KitePulse is, who built it, FAQ |

## Try it locally

```bash
git clone https://github.com/gnanam1990/kitepulse
cd kitepulse
npm install
cp .env.local.example .env.local
npm run dev
```

Requires KiteIndex running locally on port 42069. To start KiteIndex:

```bash
git clone https://github.com/gnanam1990/kiteindex
cd kiteindex/indexer
KITEINDEX_FAKE_KPASS=1 npx ponder dev --disable-ui
```

(See [KiteIndex README](https://github.com/gnanam1990/kiteindex) for full setup.)

## Sister projects

- [KiteIndex](https://github.com/gnanam1990/kiteindex) — the GraphQL indexer that powers KitePulse
- [KiteWallet](https://github.com/gnanam1990/kitewallet) — wallet viewer for individual addresses on Kite

## Contributing

Issues and PRs welcome. Especially:
- New empty-state copy ideas
- Performance improvements
- Bug reports with screenshots

## Credits

Built by [Gnanam](https://twitter.com/0x_art) ([@gnanam1990 on GitHub](https://github.com/gnanam1990)).

## License

MIT
