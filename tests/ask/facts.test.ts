import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { TransferEvent } from "@/lib/queries";

// The dashboard's own queries, fed the snapshot instead of KiteIndex, must
// show the same numbers as the Ask facts. The mock applies the time filters
// the GraphQL queries ask for; row limits are KiteIndex's and are not applied.
const source = vi.hoisted(() => ({ events: [] as TransferEvent[] }));
vi.mock("@/lib/kiteindex", () => ({
  gqlQuery: async (_query: string, vars: Record<string, number> = {}) => {
    const items = source.events.filter((e) => {
      const ts = Number(e.timestamp);
      if (vars.since !== undefined && ts < vars.since) return false;
      if (vars.start !== undefined && ts < vars.start) return false;
      if (vars.end !== undefined && ts >= vars.end) return false;
      return true;
    });
    return { transferEvents: { items }, bridgeTransfers: { items: [] } };
  },
}));

import { rankAgents } from "@/lib/aggregate";
import { buildFacts, detectIntent } from "@/lib/ask/facts";
import { loadSnapshot, type Snapshot } from "@/lib/ask/snapshot";
import { get24hAggregates, get24hPrevious, getAgentLeaderboard, getBridgeActivity } from "@/lib/queries";
import { formatUSDCECents } from "@/lib/utils";

let snap: Snapshot;
beforeAll(() => {
  snap = loadSnapshot();
  source.events = [...snap.transfers];
});
afterEach(() => vi.useRealTimers());

function atSnapshotTime() {
  vi.useFakeTimers();
  vi.setSystemTime(snap.asOf * 1000);
}

describe("the committed mainnet snapshot", () => {
  it("is real Kite Mainnet USDC.e data with its own times", () => {
    expect(snap.chainId).toBe(2366);
    expect(snap.transfers.length).toBeGreaterThan(1000);
    // "As of" is the second after the newest transfer, so that transfer is inside every window.
    expect(snap.asOf).toBe(Number(snap.transfers[0].timestamp) + 1);
    expect(snap.windowStart).toBe(snap.asOf - 7 * 86_400);
    expect(snap.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(snap.transfers.every((t) => /^0x[0-9a-f]{40}$/.test(t.from) && /^\d+$/.test(t.value))).toBe(true);
    // Newest first, as KiteIndex returns them.
    expect(Number(snap.transfers[0].blockNumber)).toBeGreaterThanOrEqual(Number(snap.transfers.at(-1)!.blockNumber));
  });
});

describe("detectIntent", () => {
  it("reads the three demo questions", () => {
    expect(detectIntent("How busy is Kite right now compared with yesterday?")).toMatchObject({ intent: "stats" });
    expect(detectIntent("Top 10 agents by spend this week")).toMatchObject({
      intent: "leaders",
      kind: "agents",
      window: "7d",
      sortBy: "spend",
      limit: 10,
    });
    expect(detectIntent("How much came across the bridge today?")).toMatchObject({ intent: "bridges", window: "24h" });
  });

  it("reads services, counts, trends, feeds and addresses", () => {
    expect(detectIntent("Which services earned the most?")).toMatchObject({
      intent: "leaders",
      kind: "services",
      sortBy: "revenue",
    });
    expect(detectIntent("busiest agents by number of transactions")).toMatchObject({ intent: "leaders", sortBy: "txCount" });
    expect(detectIntent("Show the volume trend this week")).toMatchObject({
      intent: "trend",
      metric: "volume",
      granularity: "daily",
    });
    expect(detectIntent("latest transfers")).toMatchObject({ intent: "feed" });
    const address = `0x${"ab".repeat(20)}`;
    expect(detectIntent(`what did ${address.toUpperCase().replace("0X", "0x")} do?`)).toMatchObject({
      intent: "entity",
      address,
    });
  });

  it("caps a leaderboard at ten rows", () => {
    expect(detectIntent("top 500 agents")).toMatchObject({ limit: 10 });
  });
});

describe("buildFacts", () => {
  it("matches the dashboard's 24h stats and deltas at the snapshot time", async () => {
    atSnapshotTime();
    const facts = buildFacts("How busy is Kite right now compared with yesterday?", snap);
    const current = await get24hAggregates();
    const previous = await get24hPrevious();
    const byMetric = Object.fromEntries(facts.stats.map((s) => [s.metric, s]));
    expect(byMetric.txCount.value).toBe(current.txCount);
    expect(byMetric.agents.value).toBe(current.agents);
    expect(byMetric.services.value).toBe(current.services);
    expect(byMetric.volume.display).toBe(`$${formatUSDCECents(current.volume.toString())}`);
    expect(byMetric.txCount.previous).toBe(previous.txCount);
    expect(current.txCount).toBeGreaterThan(0);
    expect(facts.snapshot).toMatchObject({ source: "snapshot", asOf: snap.asOf, usdcePaused: snap.usdce.paused });
  });

  it("ranks the week's top agents like the agents page", async () => {
    atSnapshotTime();
    const facts = buildFacts("Top 10 agents by spend this week", snap);
    const leaders = facts.leaders[0];
    const page = await getAgentLeaderboard("7d", "spend", 10);
    expect(leaders.rows.map((r) => r.address)).toEqual(page.map((p) => p.address));
    expect(leaders.rows[0].amount).toBe(`$${formatUSDCECents(page[0].totalSpent.toString())}`);
    expect(leaders.rows[0].txCount).toBe(page[0].txCount);
    expect(facts.pages.find((p) => p.id === leaders.pageId)?.href).toBe("/agents?window=7d&sort=spend");
    // Names come from the registry only; it has no entries, so none are guessed.
    expect(leaders.rows.every((r) => r.name === null)).toBe(true);
  });

  it("reports the bridge as quiet when the snapshot holds no bridge events", async () => {
    atSnapshotTime();
    const facts = buildFacts("How much came across the bridge today?", snap);
    expect(await getBridgeActivity("24h")).toEqual([]);
    expect(facts.bridge).toMatchObject({
      inCount: 0,
      outCount: 0,
      volumeIn: "$0.00",
      volumeOut: "$0.00",
      window: "24h",
    });
  });

  it("describes a known address with dashboard numbers, and an unknown one as not seen", () => {
    const top = rankAgents(snap.transfers, "spend", 1)[0];
    const facts = buildFacts(`what did ${top.address} do?`, snap);
    expect(facts.entities[0]).toMatchObject({ address: top.address, seen: true, name: null });
    expect(facts.entities[0].asAgent?.txCount).toBe(top.txCount);
    const unknown = buildFacts(`what did 0x${"00".repeat(19)}42 do?`, snap);
    expect(unknown.entities[0]).toMatchObject({ seen: false, asAgent: null, asService: null, pageId: null });
  });

  it("keeps every series inside the snapshot window, ending at the snapshot time", () => {
    const facts = buildFacts("Show the volume trend this week", snap);
    const daily = facts.series.find((s) => s.granularity === "daily" && s.metric === "volume")!;
    expect(daily.points).toHaveLength(7);
    const inWindow = snap.transfers.filter(
      (t) => Number(t.timestamp) >= snap.asOf - 7 * 86_400 && Number(t.timestamp) < snap.asOf,
    );
    // Each day sums raw units and is cut to whole dollars once, so the 7 days
    // together lose under a dollar each against the week's whole-dollar total.
    const week = Number(inWindow.reduce((sum, t) => sum + BigInt(t.value), BigInt(0)) / BigInt(1e6));
    const total = daily.points.reduce((s, p) => s + p.value, 0);
    expect(total).toBeLessThanOrEqual(week);
    expect(total).toBeGreaterThan(week - 7);
    expect(facts.series.every((s) => s.points.every((p) => p.at < snap.asOf))).toBe(true);
  });

  it("feeds the newest transfers with their hashes", () => {
    const facts = buildFacts("latest transfers", snap);
    expect(facts.feed?.rows).toHaveLength(10);
    expect(facts.feed?.rows[0].hash).toBe(snap.transfers[0].transactionHash);
  });
});
