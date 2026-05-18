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
import { getServiceLeaderboard } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime, formatNumber } from "@/lib/utils";
import { ServiceSortToggle } from "./sort-toggle";

export const metadata = {
  title: "Services — KitePulse",
  description: "Top-earning destinations on Kite Mainnet",
};

interface PageProps {
  searchParams: Promise<{ window?: string; sort?: string }>;
}

export default async function ServicesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const window = (params.window === "7d" ? "7d" : "24h") as "24h" | "7d";
  const sortBy = (params.sort === "uniquePayers" ? "uniquePayers" : "revenue") as "revenue" | "uniquePayers";

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Services</h1>
          <p className="text-muted-foreground mt-1">
            Top-earning destinations on Kite Mainnet, last {window === "24h" ? "24 hours" : "7 days"}
          </p>
        </div>
        <ServiceSortToggle currentWindow={window} currentSort={sortBy} />
      </div>

      <Suspense fallback={<LeaderboardSkeleton />} key={`${window}-${sortBy}`}>
        <ServiceLeaderboardTable window={window} sortBy={sortBy} />
      </Suspense>
    </div>
  );
}

async function ServiceLeaderboardTable({
  window,
  sortBy,
}: {
  window: "24h" | "7d";
  sortBy: "revenue" | "uniquePayers";
}) {
  const services = await getServiceLeaderboard(window, sortBy, 50);

  if (services.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No service activity in the last {window === "24h" ? "24 hours" : "7 days"} yet.{" "}
        <Link href={`/services?window=${window === "24h" ? "7d" : "24h"}`} className="underline">
          View {window === "24h" ? "7-day" : "24-hour"} window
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
            <TableHead>Service</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            <TableHead className="text-right">Unique Payers</TableHead>
            <TableHead className="text-right">Transactions</TableHead>
            <TableHead className="text-right">Last Paid</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((service, i) => (
            <TableRow key={service.address}>
              <TableCell className="font-mono text-muted-foreground">{i + 1}</TableCell>
              <TableCell>
                <Link
                  href={`/services/${service.address}`}
                  className="font-mono text-sm hover:underline text-primary"
                >
                  {shorten(service.address)}
                </Link>
              </TableCell>
              <TableCell className="text-right font-mono">${formatUSDCE(service.revenue)}</TableCell>
              <TableCell className="text-right font-mono">{service.uniquePayers}</TableCell>
              <TableCell className="text-right font-mono">{formatNumber(service.txCount)}</TableCell>
              <TableCell className="text-right text-muted-foreground text-sm">
                {formatRelativeTime(service.lastPaid)}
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
          <Skeleton className="h-4 w-20 ml-auto" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
