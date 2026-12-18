import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ask/route";
import { aggregateTransfers, calcDelta } from "@/lib/aggregate";
import { buildFacts, detectIntent, getNetworkStats } from "@/lib/ask/facts";
import { createThesysModel, ProviderError } from "@/lib/ask/live";
import { fallbackProgram, validateProgram } from "@/lib/ask/program";
import { rateLimit, rateLimitKeyCount, resetRateLimit } from "@/lib/ask/ratelimit";
import { loadSnapshot } from "@/lib/ask/snapshot";

// Findings from the independent review, each pinned by a test.
const snap = loadSnapshot();
const DAY = 86_400;
const BUSY = "How busy is Kite right now compared with yesterday?";

describe("volume delta", () => {
  it("compares raw USDC.e units, not volumes truncated to whole dollars", () => {
    const inWindow = (from: number, to: number) =>
      snap.transfers.filter((t) => Number(t.timestamp) >= from && Number(t.timestamp) < to);
    const current = aggregateTransfers(inWindow(snap.asOf - DAY, snap.asOf)).volume;
    const previous = aggregateTransfers(inWindow(snap.asOf - 2 * DAY, snap.asOf - DAY)).volume;
    const volume = getNetworkStats(snap).find((s) => s.metric === "volume")!;
    expect(volume.deltaPercent).toBeCloseTo(calcDelta(Number(current), Number(previous)), 6);
  });
});

describe("leader limit", () => {
  it("reads the limit from 'top N' or 'N agents', not from any number in the question", () => {
    expect(detectIntent("top agents over the last 7 days")).toMatchObject({ intent: "leaders", limit: 10 });
    expect(detectIntent("top 3 services by revenue")).toMatchObject({ intent: "leaders", limit: 3 });
    expect(detectIntent("the 5 biggest agents by spend this week")).toMatchObject({ intent: "leaders", limit: 5 });
  });
});

describe("model text", () => {
  const facts = buildFacts(BUSY, snap);
  const base = fallbackProgram(facts);

  it("the code-built screen still validates", () => {
    expect(validateProgram(base, facts)).toEqual({ ok: true, errors: [] });
  });

  it.each([
    ["number words in a title", (p: string) => p.replace(/Screen\("[^"]*"/, 'Screen("Volume tripled in twenty minutes"')],
    ["panic advice in a note", (p: string) => p.replace(/Note\("[^"]*"/, 'Note("Whales dumped everything, withdraw now"')],
    ["a million in a note", (p: string) => p.replace(/Note\("[^"]*"/, 'Note("Over a million moved"')],
  ])("rejects %s", (_label, edit) => {
    const program = edit(base);
    expect(program).not.toBe(base);
    expect(validateProgram(program, facts).ok).toBe(false);
  });
});

describe("rate limit", () => {
  beforeEach(() => resetRateLimit());

  it("caps all questions per minute, whatever address they claim", () => {
    const now = 1_000_000;
    let allowed = 0;
    for (let i = 0; i < 500; i++) if (rateLimit(`ip-${i}`, now).allowed) allowed++;
    expect(allowed).toBeLessThan(500);
    expect(allowed).toBeGreaterThanOrEqual(60);
  });

  it("keeps memory bounded by evicting the oldest addresses", () => {
    for (let i = 0; i < 12_000; i++) rateLimit(`ip-${i}`, i * 600);
    expect(rateLimitKeyCount()).toBeLessThanOrEqual(5_000);
  });

  it("treats very long keys by a bounded prefix", () => {
    const long = "x".repeat(10_000);
    for (let i = 0; i < 5; i++) rateLimit(`${long}${i}`, 0);
    expect(rateLimit(`${long}9`, 0).allowed).toBe(false);
  });
});

describe("POST /api/ask request checks", () => {
  beforeEach(() => {
    resetRateLimit();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubEnv("GENERATION_MODE", "");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const post = (body: string, headers: Record<string, string>) =>
    POST(new NextRequest("http://localhost/api/ask", { method: "POST", headers, body }));

  it("needs a JSON body", async () => {
    const res = await post(JSON.stringify({ question: BUSY }), { "content-type": "text/plain" });
    expect(res.status).toBe(415);
  });

  it("refuses bodies over 4 KB before parsing", async () => {
    const res = await post(JSON.stringify({ question: "a".repeat(10_000) }), { "content-type": "application/json" });
    expect(res.status).toBe(413);
  });

  it("refuses cross-site requests", async () => {
    const res = await post(JSON.stringify({ question: BUSY }), {
      "content-type": "application/json",
      "sec-fetch-site": "cross-site",
    });
    expect(res.status).toBe(403);
  });
});

describe("Thesys stream", () => {
  it("stops a provider that streams bytes with no line breaks", async () => {
    const chunk = new TextEncoder().encode("x".repeat(64_000));
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(chunk);
      },
    });
    const model = createThesysModel({
      baseUrl: "https://api.thesys.dev/v1",
      model: "m",
      apiKey: "k",
      timeoutMs: 5_000,
      fetch: (async () => new Response(body, { status: 200 })) as typeof fetch,
    });
    await expect(model("sys", "user")).rejects.toBeInstanceOf(ProviderError);
  });
});
