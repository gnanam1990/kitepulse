import {
  aggregateTransfers,
  deltaVsPrevious,
  dailyBuckets,
  hourlyBuckets,
  rankAgents,
  rankServices,
  type Metric,
} from "@/lib/aggregate";
import type { BridgeTransfer, TransferEvent } from "@/lib/queries";
import { getRegistryEntry } from "@/lib/registry";
import { formatUSDCECents } from "@/lib/utils";
import type { Snapshot } from "./snapshot";
import type {
  AskFacts,
  BridgeFact,
  EntityFact,
  FeedFact,
  LeadersFact,
  PageFact,
  SeriesFact,
  StatFact,
  Window,
} from "./types";

/*
 * The Query tools. Each is a thin call into KitePulse's own aggregation
 * (lib/aggregate.ts, shared with lib/queries.ts) over the snapshot's
 * transfers, so an Ask screen shows the numbers the dashboard would show
 * at the snapshot time. Intent comes from fixed keywords, not a model.
 */

export type IntentPlan =
  | { intent: "stats" }
  | { intent: "leaders"; kind: "agents" | "services"; window: Window; sortBy: LeadersFact["sortBy"]; limit: number }
  | { intent: "bridges"; window: Window }
  | { intent: "entity"; address: string }
  | { intent: "trend"; metric: Metric; granularity: "hourly" | "daily" }
  | { intent: "feed" };

const HOUR = 3600;
const DAY = 86_400;
const MAX_LEADERS = 10;
const FEED_ROWS = 10;
const TREND_DAYS = 7;

const ADDRESS = /\b0x[0-9a-fA-F]{40}\b/;
const WEEK = /\b(week|weekly|7\s?d|7\s?days|seven days)\b/i;
const LEADERS = /\b(top|leaders?|leaderboard|rank\w*|biggest|largest|most|busiest|whales?)\b/i;
const SERVICES = /\b(services?|earners?|earned|revenue|merchants?|receivers?)\b/i;
const AGENTS = /\b(agents?|payers?|spenders?|senders?)\b/i;
const BRIDGE = /\b(bridge[ds]?|bridging|lucid|cross-?chain|avalanche)\b/i;
const TREND = /\b(trends?|charts?|graph|over time|history|historical|daily|hourly|per (day|hour))\b/i;
const FEED = /\b(latest|recent|newest|feed|last few)\b/i;
const TRANSFERS = /\b(transfers?|payments?|transactions?)\b/i;

function metricOf(q: string): Metric {
  if (/\b(volume|usd|usdc|spend|spent|money|amount|value)\b/i.test(q)) return "volume";
  if (AGENTS.test(q)) return "agents";
  if (/\bservices?\b/i.test(q)) return "services";
  return "txCount";
}

/** "top 3 …" or "5 agents …"; any other number (like "last 7 days") is not a limit. */
function limitOf(q: string): number {
  const match = /\btop\s+(\d{1,4})\b/i.exec(q) ?? /\b(\d{1,4})\s+(?:[a-z]+\s+)?(?:agents?|services?)\b/i.exec(q);
  const n = Number(match?.[1] ?? MAX_LEADERS);
  return Math.min(Math.max(n, 1), MAX_LEADERS);
}

/** Reads what the question asks for with fixed keyword rules. */
export function detectIntent(question: string): IntentPlan {
  const q = question.trim();
  const address = ADDRESS.exec(q)?.[0];
  if (address) return { intent: "entity", address: address.toLowerCase() };
  const window: Window = WEEK.test(q) ? "7d" : "24h";
  if (BRIDGE.test(q)) return { intent: "bridges", window };
  if (LEADERS.test(q) && (SERVICES.test(q) || AGENTS.test(q))) {
    // The subject is whichever word comes first: "top services by unique
    // payers" ranks services, "top payers of services" ranks agents.
    const serviceAt = q.search(SERVICES);
    const agentAt = q.search(AGENTS);
    const services = serviceAt >= 0 && (agentAt < 0 || serviceAt < agentAt);
    const byCount = /\b(count|number|transactions?|txs?|times)\b/i.test(q);
    const byPayers = /\b(payers|users|customers)\b/i.test(q);
    return {
      intent: "leaders",
      kind: services ? "services" : "agents",
      window,
      sortBy: services ? (byPayers ? "uniquePayers" : "revenue") : byCount ? "txCount" : "spend",
      limit: limitOf(q),
    };
  }
  if (TREND.test(q)) {
    const daily = WEEK.test(q) || /\b(daily|days)\b/i.test(q);
    return { intent: "trend", metric: metricOf(q), granularity: daily ? "daily" : "hourly" };
  }
  if (FEED.test(q) && TRANSFERS.test(q)) return { intent: "feed" };
  return { intent: "stats" };
}

const usd = (raw: bigint | string) => `$${formatUSDCECents(raw.toString())}`;
/** Transfers with from <= timestamp < to. */
const between = (items: readonly TransferEvent[], from: number, to: number) =>
  items.filter((t) => Number(t.timestamp) >= from && Number(t.timestamp) < to);
const nameOf = (address: string) => getRegistryEntry(address)?.name ?? null;

const STAT_LABELS: Record<Metric, string> = {
  txCount: "Transactions / 24h",
  volume: "USDC.e Volume / 24h",
  agents: "Active Agents / 24h",
  services: "Active Services / 24h",
};
const METRIC_WORDS: Record<Metric, string> = {
  txCount: "Transactions",
  volume: "USDC.e volume (whole dollars)",
  agents: "Active agents",
  services: "Active services",
};
const STAT_ID: Record<Metric, string> = {
  txCount: "st-tx",
  volume: "st-volume",
  agents: "st-agents",
  services: "st-services",
};
const SERIES_KEY: Record<Metric, string> = { txCount: "tx", volume: "volume", agents: "agents", services: "services" };

/** getNetworkStats: the home stat cards at the snapshot time. */
export function getNetworkStats(snap: Snapshot): StatFact[] {
  const current = aggregateTransfers(between(snap.transfers, snap.asOf - DAY, snap.asOf));
  const previous = aggregateTransfers(between(snap.transfers, snap.asOf - 2 * DAY, snap.asOf - DAY));
  const whole = (v: bigint) => Number(v / BigInt(1e6));
  const values: Record<Metric, [number, number]> = {
    txCount: [current.txCount, previous.txCount],
    volume: [whole(current.volume), whole(previous.volume)],
    agents: [current.agents, previous.agents],
    services: [current.services, previous.services],
  };
  return (Object.keys(values) as Metric[]).map((metric) => {
    const [value, prev] = values[metric];
    return {
      id: STAT_ID[metric],
      metric,
      label: STAT_LABELS[metric],
      value,
      previous: prev,
      display: metric === "volume" ? usd(current.volume) : new Intl.NumberFormat("en-US").format(value),
      // Volume compares raw units: whole dollars would turn cents into zero.
      deltaPercent:
        metric === "volume" ? deltaVsPrevious(current.volume, previous.volume) : deltaVsPrevious(value, prev),
    };
  });
}

function utcLabel(at: number, granularity: "hourly" | "daily"): string {
  const d = new Date(at * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return granularity === "hourly"
    ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
    : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** getSeries: the home sparklines (hourly) or historical charts (daily), ending at the snapshot time. */
export function getSeries(snap: Snapshot, metric: Metric, granularity: "hourly" | "daily"): SeriesFact {
  const values =
    granularity === "hourly"
      ? hourlyBuckets(snap.transfers, metric, snap.asOf).map((b) => b.value)
      : dailyBuckets(snap.transfers, metric, TREND_DAYS, snap.asOf).map((b) => b.value);
  const size = granularity === "hourly" ? HOUR : DAY;
  const points = values.map((value, i) => {
    const at = snap.asOf - (values.length - i) * size;
    return { at, label: utcLabel(at, granularity), value };
  });
  const span = granularity === "hourly" ? "hour, last 24 hours" : "day, last 7 days";
  return {
    id: `se-${SERIES_KEY[metric]}-${granularity}`,
    metric,
    granularity,
    label: `${METRIC_WORDS[metric]} per ${span} (UTC)`,
    points,
  };
}

const SORT_WORDS: Record<LeadersFact["sortBy"], string> = {
  spend: "spend",
  txCount: "transfer count",
  revenue: "revenue",
  uniquePayers: "unique payers",
};

/** getLeaders: the agents or services leaderboard for one window. */
export function getLeaders(snap: Snapshot, plan: Extract<IntentPlan, { intent: "leaders" }>): LeadersFact {
  const items = between(snap.transfers, snap.asOf - (plan.window === "7d" ? 7 * DAY : DAY), snap.asOf);
  const rows =
    plan.kind === "agents"
      ? rankAgents(items, plan.sortBy === "txCount" ? "txCount" : "spend", plan.limit).map((e, i) => ({
          rank: i + 1,
          address: e.address,
          name: nameOf(e.address),
          amount: usd(e.totalSpent),
          txCount: e.txCount,
          reach: e.servicesUsed,
          lastActive: Number(e.lastActive),
        }))
      : rankServices(items, plan.sortBy === "uniquePayers" ? "uniquePayers" : "revenue", plan.limit).map((e, i) => ({
          rank: i + 1,
          address: e.address,
          name: nameOf(e.address),
          amount: usd(e.revenue),
          txCount: e.txCount,
          reach: e.uniquePayers,
          lastActive: Number(e.lastPaid),
        }));
  return {
    id: "ld-main",
    kind: plan.kind,
    window: plan.window,
    sortBy: plan.sortBy,
    label: `Top ${plan.kind} by ${SORT_WORDS[plan.sortBy]}, ${plan.window === "7d" ? "last 7 days" : "last 24 hours"}`,
    rows,
    pageId: plan.kind === "agents" ? "pg-agents" : "pg-services",
  };
}

/** getBridges: Lucid flow, computed like the bridges page. */
export function getBridges(window: Window): BridgeFact {
  // The snapshot holds no bridge rows: scripts/snapshot-mainnet.mjs found no
  // Lucid events in its window and refuses to record a window that has some.
  const bridges: BridgeTransfer[] = [];
  const sum = (dir: string) =>
    bridges.filter((b) => b.direction === dir).reduce((s, b) => s + BigInt(b.amount), BigInt(0));
  return {
    id: "br-main",
    window,
    label: `Lucid bridge, ${window === "7d" ? "last 7 days" : "last 24 hours"}`,
    inCount: bridges.filter((b) => b.direction === "in").length,
    outCount: bridges.filter((b) => b.direction === "out").length,
    volumeIn: usd(sum("in")),
    volumeOut: usd(sum("out")),
    pageId: "pg-bridges",
  };
}

/** getEntity: one address as an agent (payer) and as a service (earner) over the snapshot window. */
export function getEntity(snap: Snapshot, address: string): EntityFact {
  const addr = address.toLowerCase();
  const items = between(snap.transfers, snap.windowStart, snap.asOf);
  const agent = rankAgents(items.filter((t) => t.from.toLowerCase() === addr), "spend", 1)[0];
  const service = rankServices(items.filter((t) => t.to.toLowerCase() === addr), "revenue", 1)[0];
  return {
    id: "en-main",
    address: addr,
    name: nameOf(addr),
    seen: Boolean(agent || service),
    asAgent: agent
      ? {
          txCount: agent.txCount,
          spent: usd(agent.totalSpent),
          servicesUsed: agent.servicesUsed,
          lastActive: Number(agent.lastActive),
        }
      : null,
    asService: service
      ? {
          txCount: service.txCount,
          revenue: usd(service.revenue),
          uniquePayers: service.uniquePayers,
          lastPaid: Number(service.lastPaid),
        }
      : null,
    pageId: agent || service ? "pg-entity" : null,
  };
}

/** The newest transfers, as the home live feed lists them. */
export function getFeed(snap: Snapshot): FeedFact {
  return {
    id: "fd-recent",
    label: "Newest USDC.e transfers in the snapshot",
    rows: snap.transfers.slice(0, FEED_ROWS).map((t) => ({
      hash: t.transactionHash || null,
      from: t.from,
      to: t.to,
      amount: usd(t.value),
      at: Number(t.timestamp),
    })),
  };
}

function pagesFor(leaders: LeadersFact[], bridge: BridgeFact | null, entities: EntityFact[]): PageFact[] {
  const pages: PageFact[] = leaders.map((l) => ({
    id: l.pageId,
    href: `${l.kind === "agents" ? "/agents" : "/services"}?window=${l.window}&sort=${l.sortBy}`,
    label: `Open the ${l.kind} leaderboard`,
  }));
  if (bridge) pages.push({ id: bridge.pageId, href: `/bridges?window=${bridge.window}`, label: "Open the bridges page" });
  for (const e of entities) {
    if (!e.pageId) continue;
    pages.push({
      id: e.pageId,
      href: e.asAgent ? `/agents/${e.address}` : `/services/${e.address}`,
      label: "Open this address's profile",
    });
  }
  return pages;
}

/** Builds every fact an Ask screen for this question may show. */
export function buildFacts(question: string, snap: Snapshot): AskFacts {
  const plan = detectIntent(question);
  const defaults = [getSeries(snap, "txCount", "hourly"), getSeries(snap, "volume", "hourly")];
  // The requested trend goes first (replay charts series[0]), with no duplicate.
  const wanted = plan.intent === "trend" ? getSeries(snap, plan.metric, plan.granularity) : null;
  const series = wanted ? [wanted, ...defaults.filter((s) => s.id !== wanted.id)] : defaults;
  const leaders = plan.intent === "leaders" ? [getLeaders(snap, plan)] : [];
  const bridge = plan.intent === "bridges" ? getBridges(plan.window) : null;
  const entities = plan.intent === "entity" ? [getEntity(snap, plan.address)] : [];
  return {
    intent: plan.intent,
    snapshot: {
      source: "snapshot",
      chainId: snap.chainId,
      asOf: snap.asOf,
      windowStart: snap.windowStart,
      capturedAt: snap.capturedAt,
      usdcePaused: snap.usdce.paused,
      usdcePausedAt: snap.usdce.pausedAt,
      transferCount: snap.transfers.length,
    },
    stats: getNetworkStats(snap),
    series,
    leaders,
    feed: getFeed(snap),
    bridge,
    entities,
    pages: pagesFor(leaders, bridge, entities),
  };
}
