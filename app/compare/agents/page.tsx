import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAgentProfile } from "@/lib/queries";
import { shorten, formatUSDCE, formatNumber } from "@/lib/utils";
import Link from "next/link";

export const metadata = {
  title: "Compare Agents — KitePulse",
};

interface PageProps {
  searchParams: Promise<{ a?: string; b?: string }>;
}

export default async function CompareAgentsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const a = params.a;
  const b = params.b;

  if (!a || !b || !/^0x[a-fA-F0-9]{40}$/.test(a) || !/^0x[a-fA-F0-9]{40}$/.test(b)) {
    return (
      <div className="container max-w-screen-2xl py-6">
        <div className="text-center py-12 text-muted-foreground">
          Invalid addresses. Please provide two valid agent addresses.
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Agent Comparison</h1>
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
    getAgentProfile(addressA),
    getAgentProfile(addressB),
  ]);

  const metrics = [
    {
      label: "Total Spent",
      a: `$${formatUSDCE(profileA.totalSpent)}`,
      b: `$${formatUSDCE(profileB.totalSpent)}`,
      winner:
        Number(BigInt(profileA.totalSpent)) > Number(BigInt(profileB.totalSpent)) ? "a" : "b",
    },
    {
      label: "Transactions",
      a: formatNumber(profileA.txCount),
      b: formatNumber(profileB.txCount),
      winner: profileA.txCount > profileB.txCount ? "a" : "b",
    },
    {
      label: "Services Used",
      a: formatNumber(profileA.servicesPaid),
      b: formatNumber(profileB.servicesPaid),
      winner: profileA.servicesPaid > profileB.servicesPaid ? "a" : "b",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>Agent A:</span>
            <Link href={`/agents/${addressA}`} className="font-mono text-sm hover:underline text-primary">
              {shorten(addressA)}
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm text-muted-foreground">Total Spent</div>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profileA.totalSpent)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Transactions</div>
            <div className="text-2xl font-bold font-mono">{formatNumber(profileA.txCount)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Services Used</div>
            <div className="text-2xl font-bold font-mono">{profileA.servicesPaid}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>Agent B:</span>
            <Link href={`/agents/${addressB}`} className="font-mono text-sm hover:underline text-primary">
              {shorten(addressB)}
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm text-muted-foreground">Total Spent</div>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profileB.totalSpent)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Transactions</div>
            <div className="text-2xl font-bold font-mono">{formatNumber(profileB.txCount)}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Services Used</div>
            <div className="text-2xl font-bold font-mono">{profileB.servicesPaid}</div>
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
