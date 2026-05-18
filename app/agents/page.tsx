import { Suspense } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAgentLeaderboard } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime, formatNumber } from "@/lib/utils";
import { AgentSortToggle } from "./sort-toggle";

export const metadata = {
  title: "Agents — KitePulse",
  description: "Active payers on Kite Mainnet",
};

interface PageProps {
  searchParams: Promise<{ window?: string; sort?: string }>;
}

export default async function AgentsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const window = (params.window === "7d" ? "7d" : "24h") as "24h" | "7d";
  const sortBy = (params.sort === "txCount" ? "txCount" : "spend") as "spend" | "txCount";

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agents</h1>
          <p className="text-muted-foreground mt-1">
            Active payers on Kite Mainnet, last {window === "24h" ? "24 hours" : "7 days"}
          </p>
        </div>
        <AgentSortToggle currentWindow={window} currentSort={sortBy} />
      </div>

      <Suspense fallback={<LeaderboardSkeleton />} key={`${window}-${sortBy}`}>
        <AgentLeaderboardTable window={window} sortBy={sortBy} />
      </Suspense>
    </div>
  );
}

async function AgentLeaderboardTable({
  window,
  sortBy,
}: {
  window: "24h" | "7d";
  sortBy: "spend" | "txCount";
}) {
  const agents = await getAgentLeaderboard(window, sortBy, 50);

  if (agents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No agent activity in the last {window === "24h" ? "24 hours" : "7 days"} yet.
        Kite Mainnet is still very early — check back soon, or{" "}
        <Link href={`/agents?window=${window === "24h" ? "7d" : "24h"}`} className="underline">
          view {window === "24h" ? "7-day" : "24-hour"} window
        </Link>
        .
      </div>
    );
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">Rank</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead className="text-right">Transactions</TableHead>
            <TableHead className="text-right">Total Spent</TableHead>
            <TableHead className="text-right">Services Used</TableHead>
            <TableHead className="text-right">Last Active</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {agents.map((agent, i) => (
            <TableRow key={agent.address}>
              <TableCell className="font-mono text-muted-foreground">{i + 1}</TableCell>
              <TableCell>
                <Link
                  href={`/agents/${agent.address}`}
                  className="font-mono text-sm hover:underline text-primary"
                >
                  {shorten(agent.address)}
                </Link>
              </TableCell>
              <TableCell className="text-right font-mono">{formatNumber(agent.txCount)}</TableCell>
              <TableCell className="text-right font-mono">${formatUSDCE(agent.totalSpent)}</TableCell>
              <TableCell className="text-right font-mono">{agent.servicesUsed}</TableCell>
              <TableCell className="text-right text-muted-foreground text-sm">
                {formatRelativeTime(agent.lastActive)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div className="border rounded-lg p-4 space-y-3">
      {[...Array(10)].map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-4 w-8" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-16 ml-auto" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
