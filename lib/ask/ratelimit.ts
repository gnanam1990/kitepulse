/*
 * Limits for POST /api/ask: a few questions per minute per address, and a
 * cap on all questions per minute, so a caller who invents addresses still
 * cannot flood the server. Memory stays bounded: keys are cut to a short
 * prefix, and once too many are held the least recently used are dropped.
 */

import type { WindowCounter } from "./sharedCounter";

const PER_KEY_LIMIT = 5;
const GLOBAL_LIMIT = 120;
const WINDOW_MS = 60_000;
const MAX_KEYS = 5_000;
const MAX_KEY_CHARS = 80;

let hitsByKey = new Map<string, readonly number[]>();
let globalHits: readonly number[] = [];

const recent = (hits: readonly number[], now: number) => hits.filter((t) => t > now - WINDOW_MS);
const retryAfter = (oldest: number, now: number) => Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));

export function rateLimit(rawKey: string, now: number = Date.now()): { allowed: boolean; retryAfter?: number } {
  const key = rawKey.slice(0, MAX_KEY_CHARS);
  const hits = recent(hitsByKey.get(key) ?? [], now);
  if (hits.length >= PER_KEY_LIMIT) return { allowed: false, retryAfter: retryAfter(hits[0], now) };

  globalHits = recent(globalHits, now);
  if (globalHits.length >= GLOBAL_LIMIT) return { allowed: false, retryAfter: retryAfter(globalHits[0], now) };

  globalHits = [...globalHits, now];
  // Re-insert so Map order is least recently used first.
  hitsByKey.delete(key);
  hitsByKey.set(key, [...hits, now]);
  while (hitsByKey.size > MAX_KEYS) {
    const oldest = hitsByKey.keys().next().value;
    if (oldest === undefined) break;
    hitsByKey.delete(oldest);
  }
  return { allowed: true };
}

/**
 * The same limits kept in the shared store, so they hold across every server
 * process. Counts are per fixed minute. With no store, or when the store
 * cannot be read, this process's own limit above applies instead.
 */
export async function checkRateLimit(
  rawKey: string,
  counter: WindowCounter | null,
  now: number = Date.now(),
): Promise<{ allowed: boolean; retryAfter?: number }> {
  if (!counter) return rateLimit(rawKey, now);
  const key = rawKey.slice(0, MAX_KEY_CHARS);
  const window = Math.floor(now / WINDOW_MS);
  const wait = Math.max(1, Math.ceil(((window + 1) * WINDOW_MS - now) / 1000));
  try {
    if ((await counter(`kitepulse:rl:key:${key}:${window}`, WINDOW_MS)) > PER_KEY_LIMIT) {
      return { allowed: false, retryAfter: wait };
    }
    if ((await counter(`kitepulse:rl:all:${window}`, WINDOW_MS)) > GLOBAL_LIMIT) {
      return { allowed: false, retryAfter: wait };
    }
    return { allowed: true };
  } catch (error) {
    console.warn("Ask rate limit store unavailable, using this process's limit:", error instanceof Error ? error.name : "unknown");
    return rateLimit(rawKey, now);
  }
}

/** For tests. */
export function rateLimitKeyCount(): number {
  return hitsByKey.size;
}

/** For tests. */
export function resetRateLimit(): void {
  hitsByKey = new Map();
  globalHits = [];
}
