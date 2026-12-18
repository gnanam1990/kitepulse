import type { Metric } from "@/lib/aggregate";

/*
 * The facts an Ask screen may show. Every figure here is computed by
 * KitePulse code (lib/aggregate.ts, lib/utils.ts) before any model runs.
 * Components get ids; the browser looks the figures up by id.
 */

export type Intent = "stats" | "leaders" | "bridges" | "entity" | "trend" | "feed";
export type AskMode = "live" | "replay";
export type ReplayReason = "no_key" | "provider_unavailable" | "invalid_output" | "busy";
export type Window = "24h" | "7d";

export interface StatFact {
  id: string;
  metric: Metric;
  label: string;
  value: number;
  previous: number;
  /** Shown text, e.g. "$1.20K" for volume. */
  display: string;
  /** Null when the previous window was quiet: there is no percentage to show. */
  deltaPercent: number | null;
}

export interface SeriesFact {
  id: string;
  metric: Metric;
  granularity: "hourly" | "daily";
  label: string;
  /** `at` is the bucket start (unix seconds); `label` is "HH:00 UTC" or "M/D". */
  points: { at: number; label: string; value: number }[];
}

export interface LeaderRowFact {
  rank: number;
  address: string;
  /** From the service registry only; null when the address is not registered. */
  name: string | null;
  /** Spend or revenue, formatted. */
  amount: string;
  txCount: number;
  /** Services used (agents) or unique payers (services). */
  reach: number;
  lastActive: number;
}

export interface LeadersFact {
  id: string;
  kind: "agents" | "services";
  window: Window;
  sortBy: "spend" | "txCount" | "revenue" | "uniquePayers";
  label: string;
  rows: LeaderRowFact[];
  pageId: string;
}

export interface TransferRowFact {
  hash: string | null;
  from: string;
  to: string;
  amount: string;
  at: number;
}

export interface FeedFact {
  id: string;
  label: string;
  rows: TransferRowFact[];
}

export interface BridgeFact {
  id: string;
  window: Window;
  label: string;
  inCount: number;
  outCount: number;
  volumeIn: string;
  volumeOut: string;
  pageId: string;
}

export interface EntityFact {
  id: string;
  address: string;
  name: string | null;
  /** False when the address has no USDC.e transfer in the snapshot window. */
  seen: boolean;
  asAgent: { txCount: number; spent: string; servicesUsed: number; lastActive: number } | null;
  asService: { txCount: number; revenue: string; uniquePayers: number; lastPaid: number } | null;
  pageId: string | null;
}

export interface PageFact {
  id: string;
  href: string;
  label: string;
}

export interface SnapshotInfo {
  source: "snapshot";
  chainId: number;
  /** Unix seconds: every window ends here. */
  asOf: number;
  windowStart: number;
  capturedAt: string;
  usdcePaused: boolean;
  usdcePausedAt: string | null;
  transferCount: number;
}

export interface AskFacts {
  intent: Intent;
  snapshot: SnapshotInfo;
  stats: StatFact[];
  series: SeriesFact[];
  leaders: LeadersFact[];
  feed: FeedFact | null;
  bridge: BridgeFact | null;
  entities: EntityFact[];
  pages: PageFact[];
}
