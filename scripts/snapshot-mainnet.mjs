#!/usr/bin/env node
/*
 * Records a read-only snapshot of real Kite Mainnet data for the Ask page.
 *
 * KitePulse normally reads KiteIndex. When no indexer is serving, Ask
 * builds its facts from this committed snapshot instead. The script reads
 * public data from the public Kite RPC (eth_getLogs, eth_getBlockByNumber,
 * eth_call). It sends no transactions and needs no key.
 *
 *   npm run snapshot:mainnet   # writes fixtures/kite-mainnet-snapshot.json
 *
 * The window is the WINDOW_DAYS days of USDC.e transfers that end at the
 * newest USDC.e transfer. If the token is quiet (on 2026-12-18 it is
 * paused), that is earlier than the capture time, and the file records both.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RPC = process.env.KITE_RPC_URL || "https://rpc-virginia.gokite.ai";
const USDC_E = "0x7ab6f3ed87c42ef0adb67ed95090f8bf5240149e";
const LUCID = "0x92e2391d0836e10b9e5eab5d56bfc286fadec25b";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const PAUSE = "0x6985a02210a168e66602d3235cb6db0e70f92b3ba4d376a33c0f3d9434bff625"; // Pause()
const WINDOW_DAYS = 7;
const RANGE = 50_000;
const BATCH = 100;
/** Full transaction hashes are kept only for the newest transfers (the feed). */
const HASHES_KEPT = 50;
/** Scanning stops this far back; older history is pruned on the public nodes. */
const OLDEST_BLOCK = 1_000_000;

const hex = (n) => "0x" + n.toString(16);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(body) {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const res = await fetch(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      const items = Array.isArray(json) ? json : [json];
      if (items.every((i) => !i.error && i.result !== undefined)) return json;
    } catch {
      // retry below
    }
    await sleep(200 + attempt * 100);
  }
  throw new Error(`RPC kept failing for ${Array.isArray(body) ? body[0].method : body.method}`);
}

async function rpc(method, params) {
  return (await post({ jsonrpc: "2.0", id: 1, method, params })).result;
}

async function logs(address, fromBlock, toBlock, topics) {
  return rpc("eth_getLogs", [
    { address, fromBlock: hex(fromBlock), toBlock: hex(toBlock), ...(topics ? { topics } : {}) },
  ]);
}

async function blockTime(n) {
  return parseInt((await rpc("eth_getBlockByNumber", [hex(n), false])).timestamp, 16);
}

async function blockTimes(numbers) {
  const times = new Map();
  for (let i = 0; i < numbers.length; i += BATCH) {
    const slice = numbers.slice(i, i + BATCH);
    const res = await post(
      slice.map((n, id) => ({ jsonrpc: "2.0", id, method: "eth_getBlockByNumber", params: [hex(n), false] })),
    );
    for (const item of res) times.set(slice[item.id], parseInt(item.result.timestamp, 16));
    if (i % (BATCH * 20) === 0) console.log(`  timestamps ${i}/${numbers.length}`);
  }
  return times;
}

/** Newest log of `address` matching `topics`, scanning back from `head`. */
async function newestLog(address, head, topics) {
  for (let to = head; to > OLDEST_BLOCK; to -= RANGE) {
    const found = await logs(address, Math.max(to - RANGE + 1, OLDEST_BLOCK), to, topics);
    if (found.length) return found.at(-1);
  }
  return null;
}

/** First block whose timestamp is at or after `ts` (binary search). */
async function blockAtOrAfter(ts, low, high) {
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if ((await blockTime(mid)) < ts) low = mid + 1;
    else high = mid;
  }
  return low;
}

const topicAddress = (topic) => "0x" + topic.slice(26).toLowerCase();

async function main() {
  const capturedBlock = parseInt(await rpc("eth_blockNumber", []), 16);
  const capturedAt = await blockTime(capturedBlock);
  const paused = BigInt(await rpc("eth_call", [{ to: USDC_E, data: "0x5c975abb" }, "latest"])) === 1n;
  console.log(`head ${capturedBlock}, USDC.e paused: ${paused}`);

  const pauseLog = paused ? await newestLog(USDC_E, capturedBlock, [PAUSE]) : null;
  const pausedBlock = pauseLog ? parseInt(pauseLog.blockNumber, 16) : null;
  const lastTransfer = await newestLog(USDC_E, pausedBlock ?? capturedBlock, [TRANSFER]);
  if (!lastTransfer) throw new Error("no USDC.e transfer found in the scanned history");
  const endBlock = parseInt(lastTransfer.blockNumber, 16);
  const endTs = await blockTime(endBlock);
  const startTs = endTs - WINDOW_DAYS * 86_400;
  const startBlock = await blockAtOrAfter(startTs, OLDEST_BLOCK, endBlock);
  console.log(`window blocks ${startBlock}..${endBlock}`);

  const raw = [];
  for (let from = startBlock; from <= endBlock; from += RANGE) {
    const to = Math.min(from + RANGE - 1, endBlock);
    const found = await logs(USDC_E, from, to, [TRANSFER]);
    raw.push(...found.filter((l) => l.topics.length === 3));
    console.log(`  transfers ${from}..${to}: ${found.length}`);
  }
  let bridgeEvents = 0;
  for (let from = startBlock; from <= endBlock; from += RANGE) {
    bridgeEvents += (await logs(LUCID, from, Math.min(from + RANGE - 1, endBlock))).length;
  }
  console.log(`bridge logs in window: ${bridgeEvents}`);
  if (bridgeEvents > 0) {
    throw new Error("Lucid bridge events found in the window: add decoding before recording");
  }

  const blocks = [...new Set(raw.map((l) => parseInt(l.blockNumber, 16)))].sort((a, b) => a - b);
  const times = await blockTimes(blocks);
  const pausedAt = pausedBlock ? await blockTime(pausedBlock) : null;

  const rows = raw
    .map((l) => ({
      from: topicAddress(l.topics[1]),
      to: topicAddress(l.topics[2]),
      value: BigInt(l.data).toString(),
      block: parseInt(l.blockNumber, 16),
      ts: times.get(parseInt(l.blockNumber, 16)),
      logIndex: parseInt(l.logIndex, 16),
      hash: l.transactionHash,
    }))
    // Newest first, as KiteIndex returns them (orderBy blockNumber desc).
    .sort((a, b) => b.block - a.block || b.logIndex - a.logIndex);

  const addresses = [];
  const index = new Map();
  const intern = (a) => {
    if (!index.has(a)) {
      index.set(a, addresses.length);
      addresses.push(a);
    }
    return index.get(a);
  };
  const transfers = rows.map((r, i) => {
    const row = [intern(r.from), intern(r.to), r.value, r.block, r.ts, r.logIndex];
    return i < HASHES_KEPT ? [...row, r.hash] : row;
  });

  const snapshot = {
    note: "Real Kite Mainnet data read from the public RPC by scripts/snapshot-mainnet.mjs. Read-only; no keys.",
    chainId: 2366,
    rpc: RPC,
    capturedAt: new Date(capturedAt * 1000).toISOString(),
    capturedBlock,
    usdce: {
      address: USDC_E,
      paused,
      pausedAt: pausedAt ? new Date(pausedAt * 1000).toISOString() : null,
      pausedBlock,
    },
    window: { days: WINDOW_DAYS, startBlock, endBlock, start: startTs, end: endTs },
    bridge: { address: LUCID, eventsInWindow: bridgeEvents },
    rowFormat: ["fromIndex", "toIndex", "valueRaw6dp", "blockNumber", "timestamp", "logIndex", "transactionHash?"],
    addresses,
    transfers,
  };
  const out = fileURLToPath(new URL("../fixtures/kite-mainnet-snapshot.json", import.meta.url));
  writeFileSync(out, JSON.stringify(snapshot) + "\n");
  console.log(`wrote ${transfers.length} transfers, ${addresses.length} addresses to ${out}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
