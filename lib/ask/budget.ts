/*
 * A global cap on model calls per time window, on top of the per-address
 * rate limit, so rotating addresses cannot run up paid inference. When the
 * budget is spent, Ask answers with the code-built screen instead.
 */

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
