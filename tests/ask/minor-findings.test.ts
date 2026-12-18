import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ask/route";
import { hourlyBuckets, dailyBuckets } from "@/lib/aggregate";
import { buildFacts, detectIntent, getEntity } from "@/lib/ask/facts";
import { fallbackProgram, modelInput } from "@/lib/ask/program";
import { clampQuestion, MAX_QUESTION_CHARS } from "@/lib/ask/question";
import { resetRateLimit } from "@/lib/ask/ratelimit";
import { loadSnapshot } from "@/lib/ask/snapshot";
import { formatUSDCECents } from "@/lib/utils";
import AskPage from "@/app/ask/page";

// The PR #2 Minor findings left open by PR #3, each pinned by a test.
const snap = loadSnapshot();

describe("cents in Ask money displays", () => {
  it("keeps cents and still abbreviates thousands and millions", () => {
    expect(formatUSDCECents(BigInt(100_000))).toBe("0.10");
    expect(formatUSDCECents("1234567")).toBe("1.23");
    expect(formatUSDCECents(BigInt(0))).toBe("0.00");
    expect(formatUSDCECents(BigInt(5_000_000))).toBe("5.00");
    expect(formatUSDCECents(BigInt(12_345_670_000))).toBe("12.35K");
    expect(formatUSDCECents(BigInt(2_500_000_000_000))).toBe("2.50M");
  });

  it("shows a sub-dollar spender's cents instead of $0.00", () => {
    const totals = new Map<string, bigint>();
    for (const t of snap.transfers) {
      if (Number(t.timestamp) < snap.windowStart || Number(t.timestamp) >= snap.asOf) continue;
      const from = t.from.toLowerCase();
      totals.set(from, (totals.get(from) ?? BigInt(0)) + BigInt(t.value));
    }
    const small = [...totals].find(([, v]) => v > BigInt(10_000) && v < BigInt(1_000_000));
    expect(small).toBeDefined();
    const [address, raw] = small!;
    const spent = getEntity(snap, address).asAgent!.spent;
    expect(spent).not.toBe("$0.00");
    expect(spent).toBe(`$${(Number(raw) / 1e6).toFixed(2)}`);
  });
});

describe("per-bucket volume rounding", () => {
  const NOW = 1_800_000_000;
  const at = (value: string, ago: number) => ({ from: "0xa", to: "0xb", value, timestamp: String(NOW - ago) });

  it("sums raw units before cutting a bucket to whole dollars", () => {
    const events = [at("500000", 10), at("700000", 20), at("900000", 30)];
    expect(hourlyBuckets(events, "volume", NOW).at(-1)!.value).toBe(2);
    expect(dailyBuckets(events, "volume", 7, NOW).at(-1)!.value).toBe(2);
  });
});

describe("leaderboard subject", () => {
  it("keeps services as the subject when the metric is unique payers", () => {
    expect(detectIntent("Top services by unique payers")).toMatchObject({
      intent: "leaders",
      kind: "services",
      sortBy: "uniquePayers",
    });
  });

  it("still reads agents and payers as agents", () => {
    expect(detectIntent("Top 10 agents by spend this week")).toMatchObject({ kind: "agents", sortBy: "spend" });
    expect(detectIntent("top payers this week")).toMatchObject({ kind: "agents" });
    expect(detectIntent("Which services earned the most this week?")).toMatchObject({ kind: "services" });
  });
});

describe("trend series order", () => {
  it("puts the requested series first even when it is already in the list", () => {
    const facts = buildFacts("Show the hourly volume trend", snap);
    expect(facts.series[0]).toMatchObject({ metric: "volume", granularity: "hourly" });
    const ids = facts.series.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(fallbackProgram(facts)).toContain('TrendChart("se-volume-hourly")');
  });

  it("keeps a new series first and the default pair after it", () => {
    const facts = buildFacts("Show the transaction trend this week", snap);
    expect(facts.series.map((s) => s.id)).toEqual(["se-tx-daily", "se-tx-hourly", "se-volume-hourly"]);
  });
});

describe("address redaction", () => {
  it("redacts an address with an uppercase 0X prefix before the model sees it", () => {
    const question = "Who is 0X0000000000000000000000000000000000000042 and 0xAbCdEf0123456789abcdef0123456789ABCDEF01?";
    const input = modelInput(question, buildFacts(question, snap));
    expect(input).not.toMatch(/0[xX][0-9a-fA-F]{6,}/);
    expect(input.match(/\[address\]/g)).toHaveLength(2);
  });
});

describe("question truncation", () => {
  it("never splits a surrogate pair at the 500-unit limit", () => {
    const q = clampQuestion(`${"a".repeat(MAX_QUESTION_CHARS - 1)}😀`);
    expect(q.length).toBeLessThanOrEqual(MAX_QUESTION_CHARS);
    expect(() => encodeURIComponent(q)).not.toThrow();
    expect(clampQuestion(`${"a".repeat(MAX_QUESTION_CHARS - 2)}😀`)).toHaveLength(MAX_QUESTION_CHARS);
  });

  it("trims and caps plain text", () => {
    expect(clampQuestion("  hi  ")).toBe("hi");
    expect(clampQuestion("x".repeat(600))).toHaveLength(MAX_QUESTION_CHARS);
  });

  it("gives the same text when clamped twice, even if the cut lands after a space", () => {
    const once = clampQuestion(`${"x".repeat(MAX_QUESTION_CHARS - 1)} and more`);
    expect(clampQuestion(once)).toBe(once);
  });

  it("the Ask page hands the panel a well-formed question", async () => {
    const page = await AskPage({ searchParams: Promise.resolve({ q: `${"a".repeat(499)}😀` }) });
    const panel = (page.props.children as { props: { initialQuestion?: string } }[])[1];
    expect(() => encodeURIComponent(panel.props.initialQuestion!)).not.toThrow();
  });
});

function post(ip: string) {
  return POST(
    new NextRequest("http://localhost/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip, "x-forwarded-for": `${ip}, ${ip}` },
      body: JSON.stringify({ question: "latest transfers" }),
    }),
  );
}

describe("caller headers and the per-address quota", () => {
  beforeEach(() => {
    resetRateLimit();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubEnv("GENERATION_MODE", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("ASK_TRUST_PROXY_HEADERS", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not let a direct caller pick a new address per request", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 40; i++) statuses.push((await post(`198.51.100.${i}`)).status);
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
  });

  it("gives a direct deployment one site-wide bucket, not one visitor's 5 a minute", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) statuses.push((await post("198.51.100.1")).status);
    expect(statuses.every((s) => s === 200)).toBe(true);
  });

  it("behind a trusted proxy, ignores a caller's x-real-ip and counts the proxy's last hop", async () => {
    vi.stubEnv("ASK_TRUST_PROXY_HEADERS", "1");
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await POST(
        new NextRequest("http://localhost/api/ask", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-real-ip": `10.0.0.${i}`,
            "x-forwarded-for": `10.0.0.${i}, 203.0.113.50`,
          },
          body: JSON.stringify({ question: "latest transfers" }),
        }),
      );
      statuses.push(res.status);
    }
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
  });

  it("trusts the proxy's address on Vercel, which overwrites these headers", async () => {
    vi.stubEnv("VERCEL", "1");
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await post(`198.51.100.${i}`)).status);
    expect(statuses.every((s) => s === 200)).toBe(true);
  });
});
