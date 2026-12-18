import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ask/route";
import { resetRateLimit } from "@/lib/ask/ratelimit";

function ask(body: unknown, ip = "203.0.113.7") {
  return POST(
    new NextRequest("http://localhost/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body: JSON.stringify(body),
    }),
  );
}

function events(text: string) {
  return text
    .split("\n\n")
    .filter(Boolean)
    .map((block) => {
      const event = /^event: (.+)$/m.exec(block)?.[1];
      const data = JSON.parse(/^data: (.+)$/m.exec(block)?.[1] ?? "null");
      return { event, data };
    });
}

describe("POST /api/ask", () => {
  const fetchSpy = vi.fn();
  beforeEach(() => {
    resetRateLimit();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("GENERATION_MODE", "");
    vi.stubEnv("THESYS_API_KEY", "");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("streams facts, the program line by line and done, in replay mode, with no network", async () => {
    const res = await ask({ question: "Top 10 agents by spend this week" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    expect(res.headers.get("x-mode")).toBe("replay");
    expect(res.headers.get("x-facts-source")).toBe("snapshot");
    expect(res.headers.get("x-facts-digest")).toMatch(/^[0-9a-f]{16}$/);
    const list = events(await res.text());
    expect(list[0].event).toBe("facts");
    expect(list[0].data.facts.leaders[0].rows).toHaveLength(10);
    const done = list.at(-1)!;
    expect(done.event).toBe("done");
    expect(done.data).toMatchObject({ mode: "replay", reason: "no_key" });
    const streamed = list
      .filter((e) => e.event === "delta")
      .map((e) => e.data.text)
      .join("");
    expect(streamed).toBe(done.data.program);
    expect(done.data.program).toContain("LeaderTable(");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects an empty or oversized question", async () => {
    expect((await ask({ question: "  " })).status).toBe(400);
    expect((await ask({ question: "x".repeat(501) })).status).toBe(400);
    expect((await ask({ nope: true })).status).toBe(400);
  });

  it("limits questions per address", async () => {
    // Addresses from these headers count only behind a proxy that overwrites them, as Vercel does.
    vi.stubEnv("VERCEL", "1");
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await ask({ question: "latest transfers" }, "198.51.100.1")).status);
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
    expect((await ask({ question: "latest transfers" }, "198.51.100.2")).status).toBe(200);
  });
});
