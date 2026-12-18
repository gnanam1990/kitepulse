import { describe, expect, it, vi } from "vitest";
import { createModelBudget } from "@/lib/ask/budget";
import { createThesysModel, liveModelFromEnv } from "@/lib/ask/live";
import { fallbackProgram } from "@/lib/ask/program";
import { runAsk } from "@/lib/ask/run";
import { loadSnapshot } from "@/lib/ask/snapshot";

const snapshot = loadSnapshot();
const BUSY = "How busy is Kite right now compared with yesterday?";
const MODEL_PROGRAM = [
  'root = Screen("Kite against the day before", [chart, cards])',
  'chart = TrendChart("se-tx-hourly")',
  'cards = StatCards(["st-tx", "st-agents"])',
].join("\n");

describe("runAsk", () => {
  it("replays the code-built screen when no model is configured", async () => {
    const result = await runAsk(BUSY, { snapshot });
    expect(result).toMatchObject({ mode: "replay", reason: "no_key" });
    expect(result.program).toBe(fallbackProgram(result.facts));
    expect(result.digest).toMatch(/^[0-9a-f]{16}$/);
  });

  it("uses a valid model program and labels it live", async () => {
    const live = vi.fn(async () => "```openui\n" + MODEL_PROGRAM + "\n```");
    const result = await runAsk(BUSY, { snapshot, live });
    expect(result).toMatchObject({ mode: "live", program: MODEL_PROGRAM });
    const [system, user] = live.mock.calls[0] as unknown as [string, string];
    expect(system).toContain("StatCards");
    expect(user).toContain("<untrusted>");
  });

  it("falls back when the model breaks a rule", async () => {
    const live = async () => MODEL_PROGRAM.replace("Kite against the day before", "Up 40 percent");
    expect(await runAsk(BUSY, { snapshot, live })).toMatchObject({ mode: "replay", reason: "invalid_output" });
  });

  it("falls back when the provider fails", async () => {
    const live = async () => {
      throw new Error("down");
    };
    expect(await runAsk(BUSY, { snapshot, live })).toMatchObject({ mode: "replay", reason: "provider_unavailable" });
  });

  it("falls back without calling the model when the budget is spent", async () => {
    const live = vi.fn(async () => MODEL_PROGRAM);
    const result = await runAsk(BUSY, { snapshot, live, budget: () => false });
    expect(result).toMatchObject({ mode: "replay", reason: "busy" });
    expect(live).not.toHaveBeenCalled();
  });
});

describe("createModelBudget", () => {
  it("allows a fixed number of calls per window", () => {
    let t = 0;
    const budget = createModelBudget(2, 1000, () => t);
    expect([budget(), budget(), budget()]).toEqual([true, true, false]);
    t = 1001;
    expect(budget()).toBe(true);
  });
});

function sseBody(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

describe("the Thesys client", () => {
  it("streams one chat completion and joins the pieces", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          sseBody([
            'data: {"choices":[{"delta":{"content":"root = "}}]}\n\n',
            'data: {"choices":[{"delta":{"content":"Screen(\\"a\\", [])"}}]}\n\ndata: [DONE]\n\n',
          ]),
        ),
    );
    const model = createThesysModel({
      baseUrl: "https://api.thesys.dev/v1/",
      model: "m",
      apiKey: "k",
      timeoutMs: 1000,
      fetch: fetchMock as unknown as typeof fetch,
    });
    expect(await model("sys", "user")).toBe('root = Screen("a", [])');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.thesys.dev/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer k");
    expect(JSON.parse(init.body as string)).toMatchObject({ model: "m", stream: true });
  });

  it("throws on a provider error status", async () => {
    const model = createThesysModel({
      baseUrl: "https://api.thesys.dev/v1",
      model: "m",
      apiKey: "k",
      timeoutMs: 1000,
      fetch: (async () => new Response("nope", { status: 401 })) as unknown as typeof fetch,
    });
    await expect(model("s", "u")).rejects.toThrow("provider status 401");
  });

  it("is only built when live mode, a key and a model are all set, over https", () => {
    const base = { THESYS_API_KEY: "k", MODEL_NAME: "m", GENERATION_MODE: "live" };
    expect(liveModelFromEnv(base as unknown as NodeJS.ProcessEnv)).toBeTypeOf("function");
    expect(liveModelFromEnv({ ...base, GENERATION_MODE: "replay" } as unknown as NodeJS.ProcessEnv)).toBeUndefined();
    expect(liveModelFromEnv({ ...base, THESYS_API_KEY: "" } as unknown as NodeJS.ProcessEnv)).toBeUndefined();
    expect(liveModelFromEnv({ ...base, MODEL_NAME: " " } as unknown as NodeJS.ProcessEnv)).toBeUndefined();
    expect(
      liveModelFromEnv({ ...base, MODEL_BASE_URL: "http://evil.example" } as unknown as NodeJS.ProcessEnv),
    ).toBeUndefined();
  });
});
