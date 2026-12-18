import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ask/route";
import { createSharedModelBudget } from "@/lib/ask/budget";
import { checkRateLimit, resetRateLimit } from "@/lib/ask/ratelimit";
import { sharedCounterFromEnv, type WindowCounter } from "@/lib/ask/sharedCounter";

/*
 * The model budget and the per-address limit, kept in a store every server
 * process shares. A Map stands in for the store, so two "processes" (two
 * budgets built separately) see the same counts.
 */
function memoryStore(): WindowCounter {
  const counts = new Map<string, number>();
  return async (key) => {
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    return n;
  };
}
const broken: WindowCounter = async () => {
  throw new Error("store down");
};

describe("shared model budget", () => {
  it("caps model calls across processes, not per process", async () => {
    const store = memoryStore();
    const t = 5_000;
    const a = createSharedModelBudget(store, { limit: 3, windowMs: 1_000, now: () => t });
    const b = createSharedModelBudget(store, { limit: 3, windowMs: 1_000, now: () => t });
    const results = [await a(), await b(), await a(), await b(), await a()];
    expect(results.filter(Boolean)).toHaveLength(3);
  });

  it("opens again in the next window", async () => {
    const store = memoryStore();
    let t = 5_000;
    const budget = createSharedModelBudget(store, { limit: 1, windowMs: 1_000, now: () => t });
    expect([await budget(), await budget()]).toEqual([true, false]);
    t += 1_000;
    expect(await budget()).toBe(true);
  });

  it("refuses the paid call when the store cannot be read", async () => {
    const budget = createSharedModelBudget(broken, { limit: 30, windowMs: 1_000, now: () => 0 });
    expect(await budget()).toBe(false);
  });
});

describe("shared per-address limit", () => {
  beforeEach(() => resetRateLimit());

  it("counts one address across processes", async () => {
    const store = memoryStore();
    const allowed: boolean[] = [];
    for (let i = 0; i < 8; i++) allowed.push((await checkRateLimit("ask:203.0.113.9", store, 1_000)).allowed);
    expect(allowed.filter(Boolean)).toHaveLength(5);
    expect((await checkRateLimit("ask:203.0.113.10", store, 1_000)).allowed).toBe(true);
  });

  it("falls back to this process's limit when the store is down", async () => {
    const allowed: boolean[] = [];
    for (let i = 0; i < 8; i++) allowed.push((await checkRateLimit("ask:203.0.113.9", broken, 1_000)).allowed);
    expect(allowed.filter(Boolean)).toHaveLength(5);
  });

  it("uses this process's limit when no store is configured", async () => {
    const allowed: boolean[] = [];
    for (let i = 0; i < 8; i++) allowed.push((await checkRateLimit("ask:203.0.113.9", null, 1_000)).allowed);
    expect(allowed.filter(Boolean)).toHaveLength(5);
  });
});

describe("sharedCounterFromEnv (Upstash REST)", () => {
  const ok = (count: number) =>
    vi.fn(async () => new Response(JSON.stringify([{ result: count }, { result: 1 }]), { status: 200 }));

  it("is off without both settings, or with a non-https URL", () => {
    expect(sharedCounterFromEnv({})).toBeNull();
    expect(sharedCounterFromEnv({ UPSTASH_REDIS_REST_URL: "https://kv.example" })).toBeNull();
    expect(
      sharedCounterFromEnv({ UPSTASH_REDIS_REST_URL: "http://kv.example", UPSTASH_REDIS_REST_TOKEN: "t" }),
    ).toBeNull();
  });

  it("increments a key that expires with its window, in one pipeline call", async () => {
    const fetchImpl = ok(4);
    const counter = sharedCounterFromEnv(
      { UPSTASH_REDIS_REST_URL: "https://kv.example/", UPSTASH_REDIS_REST_TOKEN: "test-token" },
      fetchImpl as unknown as typeof fetch,
    )!;
    expect(await counter("kp:budget:7", 60_000)).toBe(4);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://kv.example/pipeline");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-token");
    expect(JSON.parse(String(init.body))).toEqual([
      ["INCR", "kp:budget:7"],
      ["PEXPIRE", "kp:budget:7", "60000"],
    ]);
  });

  it("skips a non-https Upstash pair and uses a valid Vercel KV pair", () => {
    expect(
      sharedCounterFromEnv({
        UPSTASH_REDIS_REST_URL: "http://kv.example",
        UPSTASH_REDIS_REST_TOKEN: "t",
        KV_REST_API_URL: "https://kv.example",
        KV_REST_API_TOKEN: "t",
      }),
    ).not.toBeNull();
  });

  it("also reads Vercel KV's variable names", () => {
    expect(sharedCounterFromEnv({ KV_REST_API_URL: "https://kv.example", KV_REST_API_TOKEN: "t" })).not.toBeNull();
  });

  it("throws on a failed or malformed reply, so callers can choose a safe default", async () => {
    const env = { UPSTASH_REDIS_REST_URL: "https://kv.example", UPSTASH_REDIS_REST_TOKEN: "t" };
    const bad = sharedCounterFromEnv(env, (async () => new Response("no", { status: 500 })) as typeof fetch)!;
    await expect(bad("k", 1_000)).rejects.toThrow();
    const odd = sharedCounterFromEnv(env, (async () => new Response("[{}]", { status: 200 })) as typeof fetch)!;
    await expect(odd("k", 1_000)).rejects.toThrow();
  });
});

describe("POST /api/ask with a shared store", () => {
  beforeEach(() => {
    resetRateLimit();
    vi.stubEnv("GENERATION_MODE", "");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://kv.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("refuses a question once the shared count for the address is over the limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([{ result: 99 }, { result: 1 }]), { status: 200 })),
    );
    const res = await POST(
      new NextRequest("http://localhost/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "203.0.113.20" },
        body: JSON.stringify({ question: "latest transfers" }),
      }),
    );
    expect(res.status).toBe(429);
  });
});
