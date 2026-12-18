/*
 * A counter every server process shares, for the Ask rate limit and the
 * model-call budget. It uses an Upstash Redis REST endpoint (also what Vercel
 * KV provides) through plain fetch, so no new dependency is needed. Without
 * one configured, the limits fall back to each process's own memory.
 *
 * One call does INCR and PEXPIRE on a key that names its time window, so a
 * key lives for one window and the count is the number of hits in it.
 */

/** Adds one hit to `key` and returns the hits counted in its window so far. */
export type WindowCounter = (key: string, windowMs: number) => Promise<number>;

type Env = Record<string, string | undefined>;

const STORE_TIMEOUT_MS = 1_500;

function storeSettings(env: Env): { url: string; token: string } | null {
  const pairs: [string | undefined, string | undefined][] = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];
  for (const [rawUrl, rawToken] of pairs) {
    const url = rawUrl?.trim().replace(/\/+$/, "");
    const token = rawToken?.trim();
    if (!url || !token) continue;
    let https = false;
    try {
      https = new URL(url).protocol === "https:";
    } catch {
      // Not a URL: treated like a non-https one.
    }
    if (https) return { url, token };
    console.warn("Ask shared store URL ignored: it must be an https URL.");
  }
  return null;
}

/** The shared counter from the environment, or null when none is set (or its URL is not https). */
export function sharedCounterFromEnv(env: Env = process.env, fetchImpl: typeof fetch = fetch): WindowCounter | null {
  const settings = storeSettings(env);
  if (!settings) return null;
  const { url, token } = settings;
  return async (key, windowMs) => {
    const res = await fetchImpl(`${url}/pipeline`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["PEXPIRE", key, String(windowMs)],
      ]),
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`shared store answered ${res.status}`);
    const body: unknown = await res.json();
    const count = Array.isArray(body) ? (body[0] as { result?: unknown } | undefined)?.result : undefined;
    if (typeof count !== "number" || !Number.isFinite(count)) throw new Error("shared store sent an unexpected reply");
    return count;
  };
}
