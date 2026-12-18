import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { TransferEvent } from "@/lib/queries";

/*
 * The committed Kite Mainnet snapshot (fixtures/kite-mainnet-snapshot.json),
 * recorded from the public RPC by scripts/snapshot-mainnet.mjs. Ask reads it
 * when no KiteIndex is serving. Every screen built from it is labelled with
 * its time; nothing here pretends to be live.
 */

const address = z.string().regex(/^0x[0-9a-f]{40}$/);
const int = () => z.number().int();
const raw = () => z.string().regex(/^\d+$/);
const row = z.union([
  z.tuple([int(), int(), raw(), int(), int(), int()]),
  z.tuple([int(), int(), raw(), int(), int(), int(), z.string().regex(/^0x[0-9a-f]{64}$/)]),
]);

const fileSchema = z.object({
  chainId: z.literal(2366),
  capturedAt: z.string(),
  capturedBlock: int(),
  usdce: z.object({
    address,
    paused: z.boolean(),
    pausedAt: z.string().nullable(),
    pausedBlock: int().nullable(),
  }),
  window: z.object({ days: int(), start: int(), end: int() }),
  // Bridge rows are not decoded yet, so only a window without bridge events is accepted.
  bridge: z.object({ address, eventsInWindow: z.literal(0) }),
  addresses: z.array(address),
  transfers: z.array(row).min(1),
});

export interface Snapshot {
  chainId: number;
  capturedAt: string;
  capturedBlock: number;
  /** Unix seconds, one after the newest transfer: every window ends here. */
  asOf: number;
  windowStart: number;
  usdce: { address: string; paused: boolean; pausedAt: string | null };
  bridgeEventsInWindow: number;
  /** Newest first, in KiteIndex's TransferEvent shape. */
  transfers: TransferEvent[];
}

export const SNAPSHOT_PATH = join("fixtures", "kite-mainnet-snapshot.json");

export function decodeSnapshot(input: unknown): Snapshot {
  const file = fileSchema.parse(input);
  const at = (i: number) => {
    const a = file.addresses[i];
    if (a === undefined) throw new Error("snapshot row points at a missing address");
    return a;
  };
  const transfers: TransferEvent[] = file.transfers.map(([from, to, value, block, ts, logIndex, hash]) => ({
    from: at(from),
    to: at(to),
    value,
    blockNumber: String(block),
    timestamp: String(ts),
    transactionHash: hash ?? "",
    logIndex,
  }));
  const asOf = Number(transfers[0].timestamp) + 1;
  return {
    chainId: file.chainId,
    capturedAt: file.capturedAt,
    capturedBlock: file.capturedBlock,
    asOf,
    windowStart: asOf - file.window.days * 86_400,
    usdce: { address: file.usdce.address, paused: file.usdce.paused, pausedAt: file.usdce.pausedAt },
    bridgeEventsInWindow: file.bridge.eventsInWindow,
    transfers,
  };
}

let cached: Snapshot | null = null;

/** Reads and validates the snapshot once per process. */
export function loadSnapshot(): Snapshot {
  cached ??= decodeSnapshot(JSON.parse(readFileSync(join(process.cwd(), SNAPSHOT_PATH), "utf8")));
  return cached;
}
