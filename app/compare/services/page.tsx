import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getServiceProfile } from "@/lib/queries";
import { shorten, formatUSDCE, formatNumber } from "@/lib/utils";
import Link from "next/link";

export const metadata = {
  title: "Compare Services — KitePulse",
};

interface PageProps {
  searchParams: Promise<{ a?: string; b?: string }>;
}

export default async function CompareServicesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const a = params.a;
  const b = params.b;

  if (!a || !b || !/^0x[a-fA-F0-9]{40}$/.test(a) || !/^0x[a-fA-F0-9]{40}$/.test(b)) {
    return (
      <div className="container max-w-screen-2xl py-6">
        <div className="text-center py-12 text-muted-foreground">
          Invalid addresses. Please provide two valid service addresses.
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Service Comparison</h1>
        <p className="text-muted-foreground mt-1">
          Comparing <span className="font-mono">{shorten(a)}</span> vs{" "}
          <span className="font-mono">{shorten(b)}</span>
        </p>
      </div>

      <Suspense fallback={<CompareSkeleton />}>
        <CompareContent addressA={a} addressB={b} />
      </Suspense>
    </div>
  );
}

async function CompareContent({
  addressA,
  addressB,
}: {
  addressA: string;
  addressB: string;
}) {
  const [profileA, profileB] = await Promise.all([
    getServiceProfile(addressA),
    getServiceProfile(addressB),
  ]);

  const metrics = [
    {
      label: "Revenue",
      a: `$${formatUSDCE(profileA.revenue)}`,
      b: `$${formatUSDCE(profileB.revenue)}`,
      winner:
        Number(BigInt(profileA.revenue)) > Number(BigInt(profileB.revenue)) ? "a" : "b",
    },
    {
      label: "Transactions",
      a: formatNumber(profileA.txCount),
      b: formatNumber(profileB.txCount),
      winner: profileA.txCount > profileB.txCount ? "a" : "b",
    },
    {
      label: "Unique Payers",
      a: formatNumber(profileA.uniquePayers),
      b: formatNumber(profileB.uniquePayers),
      winner: profileA.uniquePayers > profileB.uniquePayers ? "a" : "b",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>Service A:</span>
            <Link href={`/services/${addressA}`} className="font-mono text-sm hover:underline text-primary">
              {shorten(addressA)}
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm text-muted-foreground">Revenue</div>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profileA.revenue)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Transactions</div>
            <div className="text-2xl font-bold font-mono">{formatNumber(profileA.txCount)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Unique Payers</div>
            <div className="text-2xl font-bold font-mono">{profileA.uniquePayers}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground mb-2">Top Payers</div>
            <div className="space-y-1">
              {profileA.topPayers.slice(0, 5).map((p) => (
                <div key={p.address} className="flex justify-between text-sm">
                  <Link href={`/agents/${p.address}`} className="font-mono hover:underline text-primary">
                    {shorten(p.address)}
                  </Link>
                  <span className="font-mono">${formatUSDCE(p.totalPaid)}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>Service B:</span>
            <Link href={`/services/${addressB}`} className="font-mono text-sm hover:underline text-primary">
              {shorten(addressB)}
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm text-muted-foreground">Revenue</div>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profileB.revenue)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Transactions</div>
            <div className="text-2xl font-bold font-mono">{formatNumber(profileB.txCount)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Unique Payers</div>
            <div className="text-2xl font-bold font-mono">{profileB.uniquePayers}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground mb-2">Top Payers</div>
            <div className="space-y-1">
              {profileB.topPayers.slice(0, 5).map((p) => (
                <div key={p.address} className="flex justify-between text-sm">
                  <Link href={`/agents/${p.address}`} className="font-mono hover:underline text-primary">
                    {shorten(p.address)}
                  </Link>
                  <span className="font-mono">${formatUSDCE(p.totalPaid)}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Head-to-Head</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {metrics.map((m) => (
              <div key={m.label} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className={`text-lg font-mono ${m.winner === "a" ? "text-green-500 font-bold" : ""}`}>
                  {m.a}
                </div>
                <div className="text-sm text-muted-foreground">{m.label}</div>
                <div className={`text-lg font-mono ${m.winner === "b" ? "text-green-500 font-bold" : ""}`}>
                  {m.b}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CompareSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
