/*
 * The address the Ask rate limit counts by. x-real-ip and x-forwarded-for
 * can be written by any caller, so they are read only where a proxy is known
 * to set them:
 * - On Vercel, which overwrites both.
 * - With ASK_TRUST_PROXY_HEADERS=1, only the last x-forwarded-for hop, the
 *   one your proxy appended (many proxies append it but pass x-real-ip on).
 * Anywhere else every caller shares one site-wide bucket, so nobody can
 * claim a fresh address per request.
 */

type Env = Record<string, string | undefined>;

export const UNTRUSTED_CLIENT = "direct";

export function clientIp(headers: Headers, env: Env = process.env): string {
  const onVercel = env.VERCEL === "1";
  if (!onVercel && env.ASK_TRUST_PROXY_HEADERS !== "1") return UNTRUSTED_CLIENT;
  const realIp = onVercel ? headers.get("x-real-ip")?.trim() : undefined;
  if (realIp) return realIp;
  // The last hop is the one the nearest proxy appended; the first is whatever the caller sent.
  const hops =
    headers
      .get("x-forwarded-for")
      ?.split(",")
      .map((h) => h.trim())
      .filter(Boolean) ?? [];
  return hops.at(-1) ?? "unknown";
}
