import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ask/route";
import { aggregateTransfers, deltaVsPrevious } from "@/lib/aggregate";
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
    expect(volume.deltaPercent).toBeCloseTo(deltaVsPrevious(current, previous)!, 6);
  });

  it("gives Ask no percentage when the previous window was quiet", () => {
    const quiet = { ...snap, transfers: snap.transfers.filter((t) => Number(t.timestamp) >= snap.asOf - DAY) };
    const stats = getNetworkStats(quiet);
    expect(stats.every((s) => s.value === 0 || s.deltaPercent === null)).toBe(true);
    expect(stats.some((s) => s.deltaPercent === null)).toBe(true);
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

describe("untrusted program bounds", () => {
  const facts = buildFacts(BUSY, snap);

  it("refuses programs whose references expand past the node bound, before parsing them", () => {
    // Each level repeats the next one four times: 4^9 notes from a few hundred characters.
    const levels = Array.from({ length: 9 }, (_, i) => `a${i} = [a${i + 1}, a${i + 1}, a${i + 1}, a${i + 1}]`);
    const program = [`root = Screen("Busy", [a0])`, ...levels, `a9 = Note("Quiet window.", "info")`].join("\n");
    expect(program.length).toBeLessThan(1_000);
    const result = validateProgram(program, facts);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain("program expands too many references");
  });

  it("splits statements the way the parser does, so a nested `name =` line cannot hide references", () => {
    // Inside brackets `z0 = 1,` is part of a0, not a new statement.
    const levels = Array.from({ length: 9 }, (_, i) =>
      [`a${i} = [`, ` z${i} = 1,`, ` a${i + 1}, a${i + 1}, a${i + 1}, a${i + 1}`, `]`].join("\n"),
    );
    const program = [`root = Screen("Busy", [a0])`, ...levels, `a9 = Note("Quiet window.", "info")`].join("\n");
    expect(validateProgram(program, facts).errors).toContain("program expands too many references");
  });

  it("counts `@name` references too, which the parser resolves like plain names", () => {
    const levels = Array.from({ length: 9 }, (_, i) => `a${i} = [@a${i + 1}, @a${i + 1}, @a${i + 1}, @a${i + 1}]`);
    const program = [`root = Screen("Busy", [a0])`, ...levels, `a9 = Note("Quiet window.", "info")`].join("\n");
    expect(validateProgram(program, facts).errors).toContain("program expands too many references");
  });

  it("does not count a statement name inside a string or comment as a reference", () => {
    const words = Array.from({ length: 250 }, () => "b1").join(" ");
    const program = fallbackProgram(facts).replace(/^root = Screen\("[^"]*"/, `root = Screen("${words.slice(0, 70)}"`);
    const commented = `${program}\n# ${words}`;
    expect(validateProgram(commented, facts).errors).not.toContain("program expands too many references");
  });

  it("refuses self-referencing programs", () => {
    const program = `root = Screen("Busy", [a])\na = [b]\nb = [a]`;
    expect(validateProgram(program, facts).ok).toBe(false);
  });

  it("turns a parser exception into a validation failure, so the fallback screen is used", () => {
    const program = 'root = Screen("Kite", ' + "[".repeat(5000) + "]".repeat(5000) + ")";
    expect(program.length).toBeLessThan(12_000);
    expect(() => validateProgram(program, facts)).not.toThrow();
    expect(validateProgram(program, facts).ok).toBe(false);
  });

  it("still accepts the code-built screen and the recorded replay programs", () => {
    expect(validateProgram(fallbackProgram(facts), facts).ok).toBe(true);
    const dir = join(process.cwd(), "fixtures", "replay");
    const files = readdirSync(dir).filter((f) => f.endsWith(".oui"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const [header, ...body] = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n").split("\n");
      const question = header.replace(/^#\s*question:\s*/, "");
      expect(validateProgram(body.join("\n"), buildFacts(question, snap)), file).toEqual({ ok: true, errors: [] });
    }
  });
});
