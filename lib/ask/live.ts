import { MAX_PROGRAM_CHARS } from "./program";

/*
 * One streaming OpenAI-compatible chat completion against Thesys (or
 * MODEL_BASE_URL, https only): no tools, no retries, bounded in time and
 * size. The pieces are joined and returned whole, because the Ask route
 * validates the complete program before the browser sees any of it.
 */

export type LiveModel = (system: string, user: string, signal?: AbortSignal) => Promise<string>;

export interface LiveOptions {
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
  fetch?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://api.thesys.dev/v1";
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_STREAM_CHARS = MAX_PROGRAM_CHARS * 2;

export class ProviderError extends Error {}

function deltaOf(line: string): string | null {
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  let json: { choices?: { delta?: { content?: unknown } }[] };
  try {
    json = JSON.parse(payload);
  } catch {
    throw new ProviderError("provider sent a malformed stream event");
  }
  const content = json.choices?.[0]?.delta?.content;
  return typeof content === "string" ? content : null;
}

export function createThesysModel(options: LiveOptions): LiveModel {
  const doFetch = options.fetch ?? fetch;
  return async (system, user, signal) => {
    const timeout = AbortSignal.timeout(options.timeoutMs);
    const res = await doFetch(`${options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${options.apiKey}` },
      body: JSON.stringify({
        model: options.model,
        stream: true,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if (!res.ok || !res.body) throw new ProviderError(`provider status ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let text = "";
    let finished = false;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : (lines.pop() ?? "");
        // An unfinished line is bounded too, not only the decoded text.
        if (buffer.length > MAX_STREAM_CHARS) throw new ProviderError("provider line too long");
        for (const line of lines) {
          const piece = deltaOf(line.trim());
          if (!piece) continue;
          text += piece;
          if (text.length > MAX_STREAM_CHARS) throw new ProviderError("provider response too large");
        }
        if (done) {
          finished = true;
          return text;
        }
      }
    } finally {
      // Stopping early (error, oversize, abort) closes the upstream stream so it stops spending tokens.
      if (!finished) await reader.cancel().catch(() => undefined);
    }
  };
}

/**
 * The live model when GENERATION_MODE=live with THESYS_API_KEY and
 * MODEL_NAME set (and any MODEL_BASE_URL on https); otherwise Ask replays.
 */
export function liveModelFromEnv(env: NodeJS.ProcessEnv = process.env): LiveModel | undefined {
  if (env.GENERATION_MODE?.trim() !== "live") return undefined;
  const apiKey = env.THESYS_API_KEY?.trim();
  const model = env.MODEL_NAME?.trim();
  const baseUrl = env.MODEL_BASE_URL?.trim() || DEFAULT_BASE_URL;
  if (!apiKey || !model || !baseUrl.startsWith("https://")) return undefined;
  return createThesysModel({ baseUrl, model, apiKey, timeoutMs: DEFAULT_TIMEOUT_MS });
}
