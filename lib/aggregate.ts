/*
 * Pure aggregation over USDC.e transfer events. The KiteIndex queries in
 * lib/queries.ts and the Ask facts in lib/ask/facts.ts both call these, so a
 * number on an Ask screen is computed by the same code as the dashboard.
 */
import type { Aggregates, AgentEntry, HourlyBucket, ServiceEntry, TransferEvent } from "./queries";

export type Metric = "txCount" | "volume" | "agents" | "services";

type Movement = Pick<TransferEvent, "from" | "to" | "value">;
type TimedMovement = Movement & Pick<TransferEvent, "timestamp">;

const HOUR = 3600;
const DAY = 86_400;

/** Tx count, volume (raw 6dp), unique senders (agents) and receivers (services). */
export function aggregateTransfers(items: readonly Movement[]): Aggregates {
  const agents = new Set<string>();
  const services = new Set<string>();
  let volume = BigInt(0);
  for (const t of items) {
    agents.add(t.from.toLowerCase());
    services.add(t.to.toLowerCase());
    volume += BigInt(t.value);
  }
  return { txCount: items.length, volume, agents: agents.size, services: services.size };
}

/**
 * Percent change shown on the stat cards (dashboard and Ask). Pass USDC.e
 * volume as raw 6dp bigints: rounding to whole dollars first turns a few cents
 * into a zero baseline. Returns null, shown as "no baseline", when the previous
 * window was quiet or could not be read; two quiet windows are 0%.
 */
export function deltaVsPrevious(current: number | bigint, previous: number | bigint | null): number | null {
  if (previous === null) return null;
  const now = Number(current);
  const before = Number(previous);
  if (before === 0) return now === 0 ? 0 : null;
  return ((now - before) / before) * 100;
}

function metricValue(events: readonly Movement[], metric: Metric): number {
  switch (metric) {
    case "txCount":
      return events.length;
    case "volume":
      // Sum raw units, then cut to whole dollars once: cutting each transfer drops its cents.
      return Number(events.reduce((sum, e) => sum + BigInt(e.value), BigInt(0)) / BigInt(1e6));
    case "agents":
      return new Set(events.map((e) => e.from.toLowerCase())).size;
    case "services":
      return new Set(events.map((e) => e.to.toLowerCase())).size;
  }
}

/**
 * Splits events into `count` buckets of `size` seconds; the last one ends at now.
 * (Before this module the last bucket started at now, so it always lay in the
 * future and charts ended on an empty bucket.)
 */
function bucketize<T extends TimedMovement>(items: readonly T[], nowSec: number, count: number, size: number) {
  const starts = Array.from({ length: count }, (_, i) => nowSec - (count - i) * size);
  const buckets = starts.map(() => [] as T[]);
  for (const t of items) {
    const ts = Number(t.timestamp);
    const i = starts.findIndex((start) => ts >= start && ts < start + size);
    if (i >= 0) buckets[i].push(t);
  }
  return starts.map((start, i) => ({ start, events: buckets[i] }));
}

/** 24 hourly buckets ending now, as the home sparklines show them. */
export function hourlyBuckets(items: readonly TimedMovement[], metric: Metric, nowSec: number): HourlyBucket[] {
  return bucketize(items, nowSec, 24, HOUR).map(({ start, events }) => ({
    hour: start,
    value: metricValue(events, metric),
  }));
}

/** `days` daily buckets ending now, labelled M/D, as the historical charts show them. */
export function dailyBuckets(
  items: readonly TimedMovement[],
  metric: Metric,
  days: number,
  nowSec: number,
): { day: string; value: number }[] {
  return bucketize(items, nowSec, days, DAY).map(({ start, events }) => {
    const date = new Date(start * 1000);
    return { day: `${date.getMonth() + 1}/${date.getDate()}`, value: metricValue(events, metric) };
  });
}

/** Agent leaderboard: senders ranked by spend or transfer count. */
export function rankAgents(
  items: readonly TimedMovement[],
  sortBy: "spend" | "txCount",
  limit: number,
): AgentEntry[] {
  const agents = new Map<string, { txCount: number; totalSpent: bigint; services: Set<string>; lastActive: string }>();
  for (const t of items) {
    const addr = t.from.toLowerCase();
    const entry = agents.get(addr) ?? {
      txCount: 0,
      totalSpent: BigInt(0),
      services: new Set<string>(),
      lastActive: t.timestamp,
    };
    entry.txCount++;
    entry.totalSpent += BigInt(t.value);
    entry.services.add(t.to.toLowerCase());
    if (Number(t.timestamp) > Number(entry.lastActive)) entry.lastActive = t.timestamp;
    agents.set(addr, entry);
  }
  const entries: AgentEntry[] = Array.from(agents, ([address, e]) => ({
    address,
    txCount: e.txCount,
    totalSpent: e.totalSpent,
    servicesUsed: e.services.size,
    lastActive: e.lastActive,
  }));
  entries.sort((a, b) => (sortBy === "spend" ? Number(b.totalSpent - a.totalSpent) : b.txCount - a.txCount));
  return entries.slice(0, limit);
}

/** Service leaderboard: receivers ranked by revenue or unique payers. */
export function rankServices(
  items: readonly TimedMovement[],
  sortBy: "revenue" | "uniquePayers",
  limit: number,
): ServiceEntry[] {
  const services = new Map<string, { revenue: bigint; payers: Set<string>; txCount: number; lastPaid: string }>();
  for (const t of items) {
    const addr = t.to.toLowerCase();
    const entry = services.get(addr) ?? {
      revenue: BigInt(0),
      payers: new Set<string>(),
      txCount: 0,
      lastPaid: t.timestamp,
    };
    entry.revenue += BigInt(t.value);
    entry.payers.add(t.from.toLowerCase());
    entry.txCount++;
    if (Number(t.timestamp) > Number(entry.lastPaid)) entry.lastPaid = t.timestamp;
    services.set(addr, entry);
  }
  const entries: ServiceEntry[] = Array.from(services, ([address, e]) => ({
    address,
    revenue: e.revenue,
    uniquePayers: e.payers.size,
    txCount: e.txCount,
    lastPaid: e.lastPaid,
  }));
  entries.sort((a, b) => (sortBy === "revenue" ? Number(b.revenue - a.revenue) : b.uniquePayers - a.uniquePayers));
  return entries.slice(0, limit);
}
