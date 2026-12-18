/*
 * The address the Ask rate limit counts by. x-real-ip and x-forwarded-for
 * can be written by any caller, so they are read only where a proxy is known
 * to overwrite them: on Vercel, or when ASK_TRUST_PROXY_HEADERS=1 says the
 * server sits behind such a proxy. Anywhere else every caller shares one
 * bucket, so nobody can claim a fresh address per request.
 */

type Env = Record<string, string | undefined>;

export const UNTRUSTED_CLIENT = "direct";

export function clientIp(headers: Headers, env: Env = process.env): string {
  if (env.VERCEL !== "1" && env.ASK_TRUST_PROXY_HEADERS !== "1") return UNTRUSTED_CLIENT;
  const realIp = headers.get("x-real-ip")?.trim();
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
