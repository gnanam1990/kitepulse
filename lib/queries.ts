import { gqlQuery } from "./kiteindex";
import { publicClient } from "./kite-chain";
import { aggregateTransfers, dailyBuckets, hourlyBuckets, rankAgents, rankServices } from "./aggregate";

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

  return aggregateTransfers(data.transferEvents.items);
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

  return aggregateTransfers(data.transferEvents.items);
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

  return hourlyBuckets(data.transferEvents.items, metric, Math.floor(Date.now() / 1000));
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

  return rankAgents(data.transferEvents.items, sortBy, limit);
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

  return rankServices(data.transferEvents.items, sortBy, limit);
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

  return dailyBuckets(data.transferEvents.items, metric, days, Math.floor(Date.now() / 1000));
}
