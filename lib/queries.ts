import { gqlQuery } from "./kiteindex";
import { publicClient } from "./kite-chain";

// Types for KiteIndex GraphQL responses

export interface TransferEvent {
  from: string;
  to: string;
  value: string;
  blockNumber: string;
  timestamp: string;
  transactionHash: string;
  logIndex: number;
}

interface TransferEventsResponse {
  transferEvents: {
    items: TransferEvent[];
  };
}

export interface BridgeTransfer {
  transferId: string;
  direction: string;
  sender: string;
  recipient: string;
  amount: string;
  status: string;
  createdAtBlock: string;
  relayedAtBlock: string | null;
  receivedAtBlock: string | null;
  executedAtBlock: string | null;
  blockNumber: string;
  timestamp: string;
}

interface BridgeTransfersResponse {
  bridgeTransfers: {
    items: BridgeTransfer[];
  };
}

export interface ValidatorRegistration {
  validatorId: string;
  owner: string;
  stakeAmount: string;
  delegationFeeBips: number;
  minStakeDuration: number;
  blockNumber: string;
  timestamp: string;
}

export interface DelegatorRegistration {
  validatorId: string;
  delegatorAddress: string;
  stakeAmount: string;
  blockNumber: string;
  timestamp: string;
}

interface ValidatorRegistrationsResponse {
  validatorRegistrations: {
    items: ValidatorRegistration[];
  };
}

interface DelegatorRegistrationsResponse {
  delegatorRegistrations: {
    items: DelegatorRegistration[];
  };
}

export interface Aggregates {
  txCount: number;
  volume: bigint;
  agents: number;
  services: number;
}

export interface HourlyBucket {
  hour: number;
  value: number;
}

// Leaderboard types

export interface AgentEntry {
  address: string;
  txCount: number;
  totalSpent: bigint;
  servicesUsed: number;
  lastActive: string;
}

export interface ServiceEntry {
  address: string;
  revenue: bigint;
  uniquePayers: number;
  txCount: number;
  lastPaid: string;
}

export interface AgentProfile {
  address: string;
  transfers: TransferEvent[];
  totalSpent: bigint;
  txCount: number;
  servicesPaid: number;
  firstSeen: string | null;
}

export interface ServiceProfile {
  address: string;
  transfers: TransferEvent[];
  revenue: bigint;
  txCount: number;
  uniquePayers: number;
  firstEarned: string | null;
  topPayers: { address: string; totalPaid: bigint; lastPaid: string }[];
}

export interface TransactionDetail {
  hash: string;
  from: string | null;
  to: string | null;
  value: string | null;
  blockNumber: string | null;
  timestamp: string | null;
  gas: string | null;
  gasPrice: string | null;
  status: "success" | "failed" | "pending" | "unknown";
  events: TransferEvent[];
  bridgeEvents: BridgeTransfer[];
}

// Helper: get unix timestamp N hours ago
function hoursAgo(hours: number): number {
  return Math.floor(Date.now() / 1000) - hours * 3600;
}

// ==================== Phase 1 queries ====================

/** Get the N most recent transfers for the live feed */
export async function getRecentTransfers(limit = 5): Promise<TransferEvent[]> {
  const data = await gqlQuery<TransferEventsResponse>(
    `query RecentTransfers($limit: Int!) {
      transferEvents(limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          from
          to
          value
          blockNumber
          timestamp
          transactionHash
          logIndex
        }
      }
    }`,
    { limit }
  );
  return data.transferEvents.items;
}

/** Get 24h aggregates: tx count, volume, unique agents (from), unique services (to) */
export async function get24hAggregates(): Promise<Aggregates> {
  const since = hoursAgo(24);
  const data = await gqlQuery<TransferEventsResponse>(
    `query Aggregates24h($since: Int!) {
      transferEvents(where: { timestamp_gte: $since }, limit: 1000) {
        items {
          from
          to
          value
        }
      }
    }`,
    { since }
  );

  const items = data.transferEvents.items;
  const agents = new Set<string>();
  const services = new Set<string>();
  let volume = BigInt(0);

  for (const t of items) {
    agents.add(t.from.toLowerCase());
    services.add(t.to.toLowerCase());
    volume += BigInt(t.value);
  }

  return {
    txCount: items.length,
    volume,
    agents: agents.size,
    services: services.size,
  };
}

/** Get previous 24h aggregates for delta calculation */
export async function get24hPrevious(): Promise<Aggregates> {
  const start = hoursAgo(48);
  const end = hoursAgo(24);
  const data = await gqlQuery<TransferEventsResponse>(
    `query AggregatesPrevious($start: Int!, $end: Int!) {
      transferEvents(where: { timestamp_gte: $start, timestamp_lt: $end }, limit: 1000) {
        items {
          from
          to
          value
        }
      }
    }`,
    { start, end }
  );

  const items = data.transferEvents.items;
  const agents = new Set<string>();
  const services = new Set<string>();
  let volume = BigInt(0);

  for (const t of items) {
    agents.add(t.from.toLowerCase());
    services.add(t.to.toLowerCase());
    volume += BigInt(t.value);
  }

  return {
    txCount: items.length,
    volume,
    agents: agents.size,
    services: services.size,
  };
}

/** Get hourly buckets for sparkline charts (last 24 hours) */
export async function getHourlyBuckets(
  metric: "txCount" | "volume" | "agents" | "services"
): Promise<HourlyBucket[]> {
  const since = hoursAgo(24);
  const data = await gqlQuery<TransferEventsResponse>(
    `query HourlyData($since: Int!) {
      transferEvents(where: { timestamp_gte: $since }, limit: 1000) {
        items {
          from
          to
          value
          timestamp
        }
      }
    }`,
    { since }
  );

  const items = data.transferEvents.items;
  // Bucket window must align with the query window (`since`) so the oldest
  // hour of fetched data is not dropped. Buckets tile [since, since + 24h).
  const buckets: Map<number, TransferEvent[]> = new Map();

  for (let i = 0; i < 24; i++) {
    const hourStart = since + i * 3600;
    buckets.set(hourStart, []);
  }

  for (const t of items) {
    const ts = Number(t.timestamp);
    for (let i = 0; i < 24; i++) {
      const hourStart = since + i * 3600;
      const hourEnd = hourStart + 3600;
      if (ts >= hourStart && ts < hourEnd) {
        buckets.get(hourStart)!.push(t);
        break;
      }
    }
  }

  return Array.from(buckets.entries()).map(([hour, events]) => {
    let value: number;
    switch (metric) {
      case "txCount":
        value = events.length;
        break;
      case "volume":
        value = events.reduce((sum, e) => sum + Number(BigInt(e.value) / BigInt(1e6)), 0);
        break;
      case "agents":
        value = new Set(events.map((e) => e.from.toLowerCase())).size;
        break;
      case "services":
        value = new Set(events.map((e) => e.to.toLowerCase())).size;
        break;
    }
    return { hour, value };
  });
}

// ==================== Phase 2 queries ====================

/** Get agent leaderboard - top addresses by spend or tx count */
export async function getAgentLeaderboard(
  window: "24h" | "7d" = "24h",
  sortBy: "spend" | "txCount" = "spend",
  limit = 50
): Promise<AgentEntry[]> {
  const since = hoursAgo(window === "24h" ? 24 : 168);
  const data = await gqlQuery<TransferEventsResponse>(
    `query AgentLeaderboard($since: Int!, $limit: Int!) {
      transferEvents(where: { timestamp_gte: $since }, limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          from
          to
          value
          timestamp
        }
      }
    }`,
    { since, limit: Math.min(limit * 10, 5000) }
  );

  const agentMap = new Map<string, {
    txCount: number;
    totalSpent: bigint;
    services: Set<string>;
    lastActive: string;
  }>();

  for (const t of data.transferEvents.items) {
    const addr = t.from.toLowerCase();
    const existing = agentMap.get(addr) ?? {
      txCount: 0,
      totalSpent: BigInt(0),
      services: new Set<string>(),
      lastActive: t.timestamp,
    };
    existing.txCount++;
    existing.totalSpent += BigInt(t.value);
    existing.services.add(t.to.toLowerCase());
    if (Number(t.timestamp) > Number(existing.lastActive)) {
      existing.lastActive = t.timestamp;
    }
    agentMap.set(addr, existing);
  }

  const entries: AgentEntry[] = Array.from(agentMap.entries()).map(([address, data]) => ({
    address,
    txCount: data.txCount,
    totalSpent: data.totalSpent,
    servicesUsed: data.services.size,
    lastActive: data.lastActive,
  }));

  entries.sort((a, b) =>
    sortBy === "spend"
      ? Number(b.totalSpent - a.totalSpent)
      : b.txCount - a.txCount
  );

  return entries.slice(0, limit);
}

/** Get service leaderboard - top addresses by revenue or unique payers */
export async function getServiceLeaderboard(
  window: "24h" | "7d" = "24h",
  sortBy: "revenue" | "uniquePayers" = "revenue",
  limit = 50
): Promise<ServiceEntry[]> {
  const since = hoursAgo(window === "24h" ? 24 : 168);
  const data = await gqlQuery<TransferEventsResponse>(
    `query ServiceLeaderboard($since: Int!, $limit: Int!) {
      transferEvents(where: { timestamp_gte: $since }, limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          from
          to
          value
          timestamp
        }
      }
    }`,
    { since, limit: Math.min(limit * 10, 5000) }
  );

  const serviceMap = new Map<string, {
    revenue: bigint;
    payers: Set<string>;
    txCount: number;
    lastPaid: string;
  }>();

  for (const t of data.transferEvents.items) {
    const addr = t.to.toLowerCase();
    const existing = serviceMap.get(addr) ?? {
      revenue: BigInt(0),
      payers: new Set<string>(),
      txCount: 0,
      lastPaid: t.timestamp,
    };
    existing.revenue += BigInt(t.value);
    existing.payers.add(t.from.toLowerCase());
    existing.txCount++;
    if (Number(t.timestamp) > Number(existing.lastPaid)) {
      existing.lastPaid = t.timestamp;
    }
    serviceMap.set(addr, existing);
  }

  const entries: ServiceEntry[] = Array.from(serviceMap.entries()).map(([address, data]) => ({
    address,
    revenue: data.revenue,
    uniquePayers: data.payers.size,
    txCount: data.txCount,
    lastPaid: data.lastPaid,
  }));

  entries.sort((a, b) =>
    sortBy === "revenue"
      ? Number(b.revenue - a.revenue)
      : b.uniquePayers - a.uniquePayers
  );

  return entries.slice(0, limit);
}

/** Get agent profile - transfers and aggregate stats for an address as sender */
export async function getAgentProfile(address: string): Promise<AgentProfile> {
  const addr = address.toLowerCase();
  const data = await gqlQuery<TransferEventsResponse>(
    `query AgentProfile($addr: String!) {
      transferEvents(where: { from: $addr }, limit: 100, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          from
          to
          value
          blockNumber
          timestamp
          transactionHash
          logIndex
        }
      }
    }`,
    { addr }
  );

  const transfers = data.transferEvents.items;
  const services = new Set<string>();
  let totalSpent = BigInt(0);
  let firstSeen: string | null = null;

  for (const t of transfers) {
    totalSpent += BigInt(t.value);
    services.add(t.to.toLowerCase());
    if (!firstSeen || Number(t.timestamp) < Number(firstSeen)) {
      firstSeen = t.timestamp;
    }
  }

  return {
    address: addr,
    transfers,
    totalSpent,
    txCount: transfers.length,
    servicesPaid: services.size,
    firstSeen,
  };
}

/** Get service profile - transfers and aggregate stats for an address as receiver */
export async function getServiceProfile(address: string): Promise<ServiceProfile> {
  const addr = address.toLowerCase();
  const data = await gqlQuery<TransferEventsResponse>(
    `query ServiceProfile($addr: String!) {
      transferEvents(where: { to: $addr }, limit: 100, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          from
          to
          value
          blockNumber
          timestamp
          transactionHash
          logIndex
        }
      }
    }`,
    { addr }
  );

  const transfers = data.transferEvents.items;
  const payersMap = new Map<string, { totalPaid: bigint; lastPaid: string }>();
  let revenue = BigInt(0);
  let firstEarned: string | null = null;

  for (const t of transfers) {
    revenue += BigInt(t.value);
    const payer = t.from.toLowerCase();
    const existing = payersMap.get(payer) ?? { totalPaid: BigInt(0), lastPaid: t.timestamp };
    existing.totalPaid += BigInt(t.value);
    if (Number(t.timestamp) > Number(existing.lastPaid)) {
      existing.lastPaid = t.timestamp;
    }
    payersMap.set(payer, existing);
    if (!firstEarned || Number(t.timestamp) < Number(firstEarned)) {
      firstEarned = t.timestamp;
    }
  }

  const topPayers = Array.from(payersMap.entries())
    .map(([address, data]) => ({ address, ...data }))
    .sort((a, b) => Number(b.totalPaid - a.totalPaid))
    .slice(0, 10);

  return {
    address: addr,
    transfers,
    revenue,
    txCount: transfers.length,
    uniquePayers: payersMap.size,
    firstEarned,
    topPayers,
  };
}

/** Get bridge activity */
export async function getBridgeActivity(
  window: "24h" | "7d" = "24h",
  limit = 100
): Promise<BridgeTransfer[]> {
  const since = hoursAgo(window === "24h" ? 24 : 168);
  const data = await gqlQuery<BridgeTransfersResponse>(
    `query BridgeActivity($since: Int!, $limit: Int!) {
      bridgeTransfers(where: { timestamp_gte: $since }, limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          transferId
          direction
          sender
          recipient
          amount
          status
          createdAtBlock
          relayedAtBlock
          receivedAtBlock
          executedAtBlock
          blockNumber
          timestamp
        }
      }
    }`,
    { since, limit }
  );
  return data.bridgeTransfers.items;
}

/** Get validators list */
export async function getValidators(limit = 100): Promise<ValidatorRegistration[]> {
  const data = await gqlQuery<ValidatorRegistrationsResponse>(
    `query Validators($limit: Int!) {
      validatorRegistrations(limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          validatorId
          owner
          stakeAmount
          delegationFeeBips
          minStakeDuration
          blockNumber
          timestamp
        }
      }
    }`,
    { limit }
  );
  return data.validatorRegistrations.items;
}

/** Get delegators list */
export async function getDelegators(limit = 100): Promise<DelegatorRegistration[]> {
  const data = await gqlQuery<DelegatorRegistrationsResponse>(
    `query Delegators($limit: Int!) {
      delegatorRegistrations(limit: $limit, orderBy: "blockNumber", orderDirection: "desc") {
        items {
          validatorId
          delegatorAddress
          stakeAmount
          blockNumber
          timestamp
        }
      }
    }`,
    { limit }
  );
  return data.delegatorRegistrations.items;
}

/** Get all events for a specific transaction hash */
export async function getTransactionEvents(hash: string): Promise<TransactionDetail> {
  const data = await gqlQuery<TransferEventsResponse & BridgeTransfersResponse>(
    `query TxEvents($hash: String!) {
      transferEvents(where: { transactionHash: $hash }, limit: 50) {
        items {
          from
          to
          value
          blockNumber
          timestamp
          transactionHash
          logIndex
        }
      }
      bridgeTransfers(where: { transactionHash: $hash }, limit: 10) {
        items {
          transferId
          direction
          sender
          recipient
          amount
          status
          createdAtBlock
          relayedAtBlock
          receivedAtBlock
          executedAtBlock
          blockNumber
          timestamp
        }
      }
    }`,
    { hash: hash.toLowerCase() }
  );

  const events = data.transferEvents.items;
  const bridgeEvents = data.bridgeTransfers.items;

  // Try viem fallback for on-chain details
  let chainData: {
    from: string | null;
    to: string | null;
    value: string | null;
    blockNumber: string | null;
    timestamp: string | null;
    gas: string | null;
    gasPrice: string | null;
    status: "success" | "failed" | "pending" | "unknown";
  } = {
    from: null,
    to: null,
    value: null,
    blockNumber: null,
    timestamp: null,
    gas: null,
    gasPrice: null,
    status: "unknown",
  };

  try {
    const tx = await Promise.race([
      publicClient.getTransaction({ hash: hash as `0x${string}` }),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
    ]);

    if (tx) {
      const receipt = await publicClient.getTransactionReceipt({
        hash: hash as `0x${string}`,
      }).catch(() => null);

      chainData = {
        from: tx.from,
        to: tx.to ?? null,
        value: tx.value.toString(),
        blockNumber: tx.blockNumber?.toString() ?? null,
        timestamp: null,
        gas: tx.gas?.toString() ?? null,
        gasPrice: tx.gasPrice?.toString() ?? null,
        status: receipt?.status === "success" ? "success" : receipt?.status === "reverted" ? "failed" : "pending",
      };
    }
  } catch {
    // viem fallback failed — use KiteIndex data only
  }

  // Merge: prefer chain data, fill in from events
  const firstEvent = events[0];
  return {
    hash,
    from: chainData.from ?? firstEvent?.from ?? null,
    to: chainData.to ?? firstEvent?.to ?? null,
    value: chainData.value ?? firstEvent?.value ?? null,
    blockNumber: chainData.blockNumber ?? firstEvent?.blockNumber ?? null,
    timestamp: firstEvent?.timestamp ?? chainData.timestamp ?? null,
    gas: chainData.gas,
    gasPrice: chainData.gasPrice,
    status: chainData.status,
    events,
    bridgeEvents,
  };
}

/** Get daily buckets for historical charts (last 30 days) */
export async function getDailyBuckets(
  metric: "txCount" | "volume" | "agents" | "services",
  days = 30
): Promise<{ day: string; value: number }[]> {
  const since = Math.floor(Date.now() / 1000) - days * 86400;
  const data = await gqlQuery<TransferEventsResponse>(
    `query DailyData($since: Int!) {
      transferEvents(where: { timestamp_gte: $since }, limit: 5000) {
        items {
          from
          to
          value
          timestamp
        }
      }
    }`,
    { since }
  );

  const items = data.transferEvents.items;
  // Bucket window must align with the query window (`since`) so the oldest
  // day of fetched data is not dropped. Buckets tile [since, since + days).
  const buckets: Map<number, TransferEvent[]> = new Map();

  for (let i = 0; i < days; i++) {
    const dayStart = since + i * 86400;
    buckets.set(dayStart, []);
  }

  for (const t of items) {
    const ts = Number(t.timestamp);
    for (let i = 0; i < days; i++) {
      const dayStart = since + i * 86400;
      const dayEnd = dayStart + 86400;
      if (ts >= dayStart && ts < dayEnd) {
        buckets.get(dayStart)!.push(t);
        break;
      }
    }
  }

  return Array.from(buckets.entries()).map(([dayStart, events]) => {
    const date = new Date(dayStart * 1000);
    const day = `${date.getMonth() + 1}/${date.getDate()}`;
    let value: number;
    switch (metric) {
      case "txCount":
        value = events.length;
        break;
      case "volume":
        value = events.reduce((sum, e) => sum + Number(BigInt(e.value) / BigInt(1e6)), 0);
        break;
      case "agents":
        value = new Set(events.map((e) => e.from.toLowerCase())).size;
        break;
      case "services":
        value = new Set(events.map((e) => e.to.toLowerCase())).size;
        break;
    }
    return { day, value };
  });
}
