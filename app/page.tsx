import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Hero } from "@/components/home/hero";
import { StatCardsRow } from "@/components/home/stat-cards-row";
import { LiveFeed } from "@/components/home/live-feed";
import { SparklineRow } from "@/components/home/sparkline-row";
import { HistoricalTrends } from "@/components/home/historical-trends";
import { getRecentTransfers } from "@/lib/queries";

export default async function HomePage() {
  const transfers = await getRecentTransfers(5).catch(() => []);

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <Hero />

      <Suspense fallback={<StatCardsSkeleton />}>
        <StatCardsRow />
      </Suspense>

      <LiveFeed initialTransfers={transfers} />

      <Suspense fallback={<SparklineRowSkeleton />}>
        <SparklineRow />
      </Suspense>

      <Suspense fallback={<HistoricalSkeleton />}>
        <HistoricalTrends />
      </Suspense>
    </div>
  );
}

function StatCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[...Array(4)].map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-24 mb-2" />
            <Skeleton className="h-5 w-20" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function SparklineRowSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[...Array(4)].map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-2">
            <Skeleton className="h-3 w-28" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-16 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function HistoricalSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-6 w-40" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-48 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
