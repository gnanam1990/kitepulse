import { StatCard } from "./stat-card";
import { get24hAggregates, get24hPrevious } from "@/lib/queries";
import { formatUSDCE } from "@/lib/utils";
import { deltaVsPrevious } from "@/lib/aggregate";

export async function StatCardsRow() {
  const [current, previous] = await Promise.all([
    get24hAggregates(),
    // Without the previous window the cards still show today's figures and
    // say there is no baseline, rather than failing the whole row.
    get24hPrevious().catch((error: unknown) => {
      // Only the error's name: never the indexer's URL or response body.
      console.error(`Stat cards: previous 24h window unavailable (${error instanceof Error ? error.name : "unknown"})`);
      return null;
    }),
  ]);

  const volumeFormatted = formatUSDCE(current.volume.toString());

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Transactions / 24h"
        value={current.txCount}
        deltaPercent={deltaVsPrevious(current.txCount, previous?.txCount ?? null)}
      />
      <StatCard
        label="USDC.e Volume / 24h"
        value={Number(current.volume / BigInt(1e6))}
        // Raw 6dp units, as Ask does: whole dollars turn cents into a zero baseline.
        deltaPercent={deltaVsPrevious(current.volume, previous?.volume ?? null)}
        format="usdce"
        formattedValue={`$${volumeFormatted}`}
      />
      <StatCard
        label="Active Agents / 24h"
        value={current.agents}
        deltaPercent={deltaVsPrevious(current.agents, previous?.agents ?? null)}
      />
      <StatCard
        label="Active Services / 24h"
        value={current.services}
        deltaPercent={deltaVsPrevious(current.services, previous?.services ?? null)}
      />
    </div>
  );
}
