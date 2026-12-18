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
| `/ask` | Ask Kite mainnet: a question in, a KitePulse screen out (OpenUI) |

## Ask Kite mainnet (OpenUI)

Type a question on the home page or at `/ask`. For example:

- *"How busy is Kite right now compared with yesterday?"*
- *"Top 10 agents by spend this week"*
- *"How much came across the bridge today?"*

The answer is a screen built from KitePulse's own components: stat cards, trend charts, sparklines, leader tables, the transfer feed, the bridge flow and an entity card.

**What OpenUI does here.** [OpenUI](https://www.openui.com) gives the model a small, typed component library (`lib/ask/spec.ts`, built with `@openuidev/lang-core` and zod) instead of free text. The model writes a short OpenUI Lang program that picks and orders those components by fact id. The browser renders it with `<Renderer>` from `@openuidev/react-lang`.

**Who computes what.**

- KitePulse code computes every number. The query tools in `lib/ask/facts.ts` turn transfers into facts, and components look figures up by id. The tools are `getNetworkStats`, `getSeries`, `getLeaders`, `getEntity` and `getBridges`.
- The model only sees ids, labels and yes/no flags, never the addresses or amounts in the snapshot facts.
- In live mode the model also receives the visitor's question, inside an `<untrusted>` block. Addresses in it (`0x` or `0X` followed by hex) are replaced with `[address]` first. Anything else the visitor typed is sent as written, including amounts such as "123 USDC.e".
- Every program is parsed with `createParser` and checked before anything renders:
  - It may use only known components and fact ids that exist.
  - It is limited to 12,000 characters, 40 nodes, depth 6 and 5 blocks.
  - The model's own text may not contain digits, links or advice.
  - `@ToAssistant`, `@OpenUrl`, queries, mutations and state are not allowed.
- If a program fails any check, a labelled screen built in code is shown instead.
- The only action is `OpenPage`. It opens one of the page links in the facts, which are internal KitePulse routes, and nothing else. Nothing on this screen signs, sends, bridges or writes data.

**Run it.**

```bash
npm install
npm run dev          # then open http://localhost:3000/ask
npm test             # aggregation, facts, validator, route and rendering tests
```

Replay is the default and needs no key and no network: each question gets a screen built in code from the committed snapshot. To try the live model, set these in `.env.local`:

- `GENERATION_MODE=live`
- `THESYS_API_KEY`
- `MODEL_NAME`
- `MODEL_BASE_URL` (optional, https only)

Questions are capped at 5 per minute per IP and 120 per minute overall, and live model calls at 30 per minute overall. If the model is busy, unavailable or returns something invalid, the screen falls back to replay and says why.

- **Shared limits.** These caps hold across every server process only when a shared store is set: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or Vercel KV's `KV_REST_API_URL` and `KV_REST_API_TOKEN` (https only). Without one, each process keeps its own count, so N processes allow up to N times the caps. The shared counts use fixed minutes, so up to twice a cap can pass around a minute boundary. If the store cannot be read, the paid model call is refused (replay), and questions fall back to the process's own limit.
- **Which address is counted.**
  - On Vercel, which overwrites `x-real-ip` and `x-forwarded-for`, both headers are trusted.
  - With `ASK_TRUST_PROXY_HEADERS=1`, only the last `x-forwarded-for` hop is read. That is the hop your own proxy appends.
  - Anywhere else, all callers share one site-wide bucket of 30 questions per minute instead of the 5-per-IP limit.
- **Shared links.** A link to `/ask?q=…` only fills in the question; the visitor presses Ask. The home ask bar asks straight away, because it marks the question in the tab's session storage before opening `/ask`. To refresh the snapshot from the public RPC (read-only), run `npm run snapshot:mainnet`.

**Limits, honestly.**

- **Not live.** No KiteIndex is hosted, so Ask reads `fixtures/kite-mainnet-snapshot.json`. It holds 21,275 real USDC.e transfers from Kite Mainnet's public RPC, recorded on 2026-12-18. Every screen shows the snapshot time.
- **USDC.e has been paused since 2026-11-12 16:43 UTC.** The snapshot covers the 7 days ending at its last transfer, so "now" means the snapshot time.
- **Bridge activity is zero.** No Lucid AssetController events were found in that window, and the screen says so rather than inventing activity.
- **Live mode has not been run against Thesys.** It is unit-tested with a fake `fetch` only.
- **Questions are routed by keywords**, not by the model. Code decides which facts exist; the model only shapes the screen.
- **The `fixtures/replay/*.oui` programs are hand-written** in the model's format. They are used in tests and are not recorded model output.
- **The hourly and daily buckets were fixed.** Before this change the newest bucket started at "now", so it was always empty, and the oldest hour was dropped. As a result the dashboard's charts change slightly.
- **The snapshot has no row cap.** The dashboard's indexer queries return at most 1,000 rows (5,000 for leaderboards). The snapshot facts count every transfer in the window.

## Try it locally

```bash
git clone https://github.com/gnanam1990/kitepulse
cd kitepulse
npm install
cp .env.example .env.local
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
