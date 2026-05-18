import { StatCard } from "./stat-card";
import { get24hAggregates, get24hPrevious } from "@/lib/queries";
import { formatUSDCE } from "@/lib/utils";

function calcDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export async function StatCardsRow() {
  const [current, previous] = await Promise.all([
    get24hAggregates(),
    get24hPrevious(),
  ]);

  const volumeFormatted = formatUSDCE(current.volume.toString());

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Transactions / 24h"
        value={current.txCount}
        deltaPercent={calcDelta(current.txCount, previous.txCount)}
      />
      <StatCard
        label="USDC.e Volume / 24h"
        value={Number(current.volume / BigInt(1e6))}
        deltaPercent={calcDelta(
          Number(current.volume / BigInt(1e6)),
          Number(previous.volume / BigInt(1e6))
        )}
        format="usdce"
        formattedValue={`$${volumeFormatted}`}
      />
      <StatCard
        label="Active Agents / 24h"
        value={current.agents}
        deltaPercent={calcDelta(current.agents, previous.agents)}
      />
      <StatCard
        label="Active Services / 24h"
        value={current.services}
        deltaPercent={calcDelta(current.services, previous.services)}
      />
    </div>
  );
}
