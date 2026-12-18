import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createModelBudget } from "@/lib/ask/budget";
import { liveModelFromEnv } from "@/lib/ask/live";
import { rateLimit } from "@/lib/ask/ratelimit";
import { runAsk } from "@/lib/ask/run";
import { loadSnapshot } from "@/lib/ask/snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * POST /api/ask: read-only. Builds facts from the committed Kite Mainnet
 * snapshot with KitePulse's own aggregation, lets the model pick OpenUI
 * components (or uses the code-built screen), validates the program, then
 * streams it as server-sent events: facts, delta..., done.
 * Nothing here signs, sends, bridges, stakes or writes.
 */

const RequestSchema = z.object({
  question: z.string().trim().min(1).max(500),
});

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** All model calls from this server instance share one per-minute budget. */
const modelBudget = createModelBudget();

/*
 * The client address for the rate limit. x-real-ip is set by the hosting
 * proxy; otherwise use the last x-forwarded-for hop, the one the nearest
 * proxy appended. The first hop is whatever the caller sent, so it is ignored.
 */
function clientIp(req: NextRequest): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const hops =
    req.headers
      .get("x-forwarded-for")
      ?.split(",")
      .map((h) => h.trim())
      .filter(Boolean) ?? [];
  return hops.at(-1) ?? "unknown";
}

/** A question is at most 500 characters; 4 KB leaves room for JSON and escapes. */
const MAX_BODY_BYTES = 4_096;

class BodyTooLarge extends Error {}

/** Reads the body but stops as soon as it passes the limit. */
async function readBoundedText(req: NextRequest): Promise<string> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function refuse(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  // Only the Ask page on this site may call this: no cross-site form posts
  // or shared links that spend a visitor's quota from another origin.
  if (req.headers.get("sec-fetch-site") === "cross-site") return refuse(403, "Ask from KitePulse itself.");
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return refuse(415, "Send the question as JSON.");
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return refuse(413, "Ask a question of 1 to 500 characters.");
  }

  const rl = rateLimit(`ask:${clientIp(req)}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many questions. Wait a minute and ask again.", retryAfter: rl.retryAfter },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter ?? 60) } },
    );
  }

  let body: unknown = {};
  try {
    body = JSON.parse(await readBoundedText(req));
  } catch (error) {
    if (error instanceof BodyTooLarge) return refuse(413, "Ask a question of 1 to 500 characters.");
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ask a question of 1 to 500 characters." }, { status: 400 });
  }

  let result;
  try {
    result = await runAsk(parsed.data.question, {
      snapshot: loadSnapshot(),
      live: liveModelFromEnv(),
      budget: modelBudget,
      signal: req.signal,
    });
  } catch (error) {
    console.error("Ask could not build facts:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Kite data is unavailable right now." }, { status: 503 });
  }

  const { mode, reason, program, facts, digest } = result;
  const lines = program.split("\n");
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(sse("facts", { facts, mode, reason, digest })));
      lines.forEach((line, i) => {
        const text = i < lines.length - 1 ? `${line}\n` : line;
        controller.enqueue(encoder.encode(sse("delta", { text })));
      });
      controller.enqueue(encoder.encode(sse("done", { program, mode, reason })));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      "x-mode": mode,
      "x-facts-digest": digest,
      "x-facts-source": facts.snapshot.source,
    },
  });
}
