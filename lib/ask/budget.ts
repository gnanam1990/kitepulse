/*
 * A global cap on model calls per time window, on top of the per-address
 * rate limit, so rotating addresses cannot run up paid inference. When the
 * budget is spent, Ask answers with the code-built screen instead.
 */

import type { WindowCounter } from "./sharedCounter";

export const MODEL_CALLS_PER_MINUTE = 30;
const MINUTE_MS = 60_000;

export function createModelBudget(
  limit: number = MODEL_CALLS_PER_MINUTE,
  windowMs: number = MINUTE_MS,
  now: () => number = Date.now,
): () => boolean {
  let calls: readonly number[] = [];
  return () => {
    const t = now();
    const recent = calls.filter((c) => c > t - windowMs);
    if (recent.length >= limit) {
      calls = recent;
      return false;
    }
    calls = [...recent, t];
    return true;
  };
}

/**
 * The same budget kept in the shared store, so it caps model calls across
 * every server process. Counts are per fixed window. If the store cannot be
 * read, the paid call is refused and Ask answers in replay.
 */
export function createSharedModelBudget(
  counter: WindowCounter,
  {
    limit = MODEL_CALLS_PER_MINUTE,
    windowMs = MINUTE_MS,
    now = Date.now,
  }: { limit?: number; windowMs?: number; now?: () => number } = {},
): () => Promise<boolean> {
  return async () => {
    const window = Math.floor(now() / windowMs);
    try {
      return (await counter(`kitepulse:ask:budget:${window}`, windowMs)) <= limit;
    } catch (error) {
      console.warn("Ask model budget store unavailable, replaying:", error instanceof Error ? error.name : "unknown");
      return false;
    }
  };
}
