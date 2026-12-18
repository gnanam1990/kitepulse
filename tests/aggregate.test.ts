import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TransferEvent } from "@/lib/queries";

// The existing data layer reads KiteIndex. These tests feed it fixed events
// and check that it and the pure helpers agree, so Ask facts built with the
// helpers show the same numbers as the dashboard.
const gql = vi.hoisted(() => ({ items: [] as Partial<TransferEvent>[] }));
vi.mock("@/lib/kiteindex", () => ({
  gqlQuery: async () => ({ transferEvents: { items: gql.items } }),
}));

import {
  aggregateTransfers,
  dailyBuckets,
  deltaVsPrevious,
  hourlyBuckets,
  rankAgents,
  rankServices,
} from "@/lib/aggregate";
import {
  get24hAggregates,
  getAgentLeaderboard,
  getHourlyBuckets,
  getServiceLeaderboard,
} from "@/lib/queries";

const NOW = 1_762_000_000;
const A = "0xaaaa000000000000000000000000000000000001";
const B = "0xbbbb000000000000000000000000000000000002";
const S1 = "0x5e55000000000000000000000000000000000001";
const S2 = "0x5e55000000000000000000000000000000000002";

function t(from: string, to: string, usd: number, agoSec: number, i: number): TransferEvent {
  return {
    from,
    to,
    value: String(usd * 1_000_000),
    blockNumber: String(1000 - i),
    timestamp: String(NOW - agoSec),
    transactionHash: `0x${String(i).padStart(64, "0")}`,
    logIndex: i,
  };
}

const EVENTS: TransferEvent[] = [
  t(A, S1, 5, 60, 1),
  t(A, S2, 3, 3_000, 2),
  t(B, S1, 10, 7_300, 3),
  t(A.toUpperCase().replace("0X", "0x"), S1, 1, 20_000, 4),
];

describe("pure aggregation helpers", () => {
  it("counts transfers, volume and unique agents and services, ignoring address case", () => {
    const agg = aggregateTransfers(EVENTS);
    expect(agg).toEqual({ txCount: 4, volume: BigInt(19_000_000), agents: 2, services: 2 });
  });

  it("returns zeros for an empty window", () => {
    expect(aggregateTransfers([])).toEqual({ txCount: 0, volume: BigInt(0), agents: 0, services: 0 });
  });

  it("computes the dashboard delta, and gives no percentage without a baseline", () => {
    expect(deltaVsPrevious(150, 100)).toBe(50);
    expect(deltaVsPrevious(0, 0)).toBe(0);
    // A quiet or unreadable previous window has no percentage, not +100%.
    expect(deltaVsPrevious(5, 0)).toBeNull();
    expect(deltaVsPrevious(5, null)).toBeNull();
  });

  it("compares raw USDC.e units, so cents are never rounded into a zero baseline", () => {
    expect(deltaVsPrevious(BigInt(1_250_000), BigInt(500_000))).toBe(150);
    expect(deltaVsPrevious(BigInt(1_000_000), BigInt(0))).toBeNull();
  });

  it("puts each transfer in one of 24 hourly buckets ending now", () => {
    const tx = hourlyBuckets(EVENTS, "txCount", NOW);
    expect(tx).toHaveLength(24);
    expect(tx.reduce((s, b) => s + b.value, 0)).toBe(4);
    // The newest bucket is the hour that ends now, not one in the future.
    expect(tx.at(-1)).toEqual({ hour: NOW - 3600, value: 2 });
    const vol = hourlyBuckets(EVENTS, "volume", NOW);
    expect(vol.reduce((s, b) => s + b.value, 0)).toBe(19);
  });

  it("puts each transfer in one of N daily buckets ending now", () => {
    const days = dailyBuckets(EVENTS, "txCount", 7, NOW);
    expect(days).toHaveLength(7);
    expect(days.at(-1)!.value).toBe(4);
  });

  it("ranks agents by spend and by count, and services by revenue", () => {
    expect(rankAgents(EVENTS, "spend", 10).map((e) => [e.address, Number(e.totalSpent)])).toEqual([
      [B, 10_000_000],
      [A, 9_000_000],
    ]);
    expect(rankAgents(EVENTS, "txCount", 1)[0]).toMatchObject({ address: A, txCount: 3, servicesUsed: 2 });
    expect(rankServices(EVENTS, "revenue", 10)[0]).toMatchObject({ address: S1, uniquePayers: 2, txCount: 3 });
  });
});

describe("the existing queries agree with the helpers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW * 1000);
    gql.items = EVENTS;
  });
  afterEach(() => vi.useRealTimers());

  it("get24hAggregates", async () => {
    expect(await get24hAggregates()).toEqual(aggregateTransfers(EVENTS));
  });

  it("getHourlyBuckets", async () => {
    expect(await getHourlyBuckets("agents")).toEqual(hourlyBuckets(EVENTS, "agents", NOW));
  });

  it("getAgentLeaderboard and getServiceLeaderboard", async () => {
    expect(await getAgentLeaderboard("7d", "spend", 5)).toEqual(rankAgents(EVENTS, "spend", 5));
    expect(await getServiceLeaderboard("24h", "uniquePayers", 5)).toEqual(rankServices(EVENTS, "uniquePayers", 5));
  });
});
