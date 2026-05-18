import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getServiceProfile } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime, formatNumber } from "@/lib/utils";
import { CopyButton } from "@/components/copy-button";

interface PageProps {
  params: Promise<{ address: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { address } = await params;
  return {
    title: `Service ${shorten(address)} — KitePulse`,
  };
}

export default async function ServiceProfilePage({ params }: PageProps) {
  const { address } = await params;

  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    notFound();
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <Suspense fallback={<ProfileSkeleton />}>
        <ServiceProfileContent address={address} />
      </Suspense>
    </div>
  );
}

async function ServiceProfileContent({ address }: { address: string }) {
  const profile = await getServiceProfile(address);

  if (profile.txCount === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No receiving activity at this address. It may be an agent or an inactive wallet.{" "}
        <Link href={`/agents/${address}`} className="underline">
          View as agent
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Service</h1>
        <code className="text-lg font-mono bg-muted px-3 py-1 rounded">{shorten(address)}</code>
        <CopyButton text={address} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profile.revenue)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{formatNumber(profile.txCount)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Unique Payers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{profile.uniquePayers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">First Earned</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {profile.firstEarned ? formatRelativeTime(profile.firstEarned) : "N/A"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Payers</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Rank</TableHead>
                  <TableHead>Payer</TableHead>
                  <TableHead className="text-right">Total Paid</TableHead>
                  <TableHead className="text-right">Last Paid</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profile.topPayers.map((payer, i) => (
                  <TableRow key={payer.address}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell>
                      <Link
                        href={`/agents/${payer.address}`}
                        className="font-mono text-sm hover:underline text-primary"
                      >
                        {shorten(payer.address)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono">${formatUSDCE(payer.totalPaid)}</TableCell>
                    <TableCell className="text-right text-muted-foreground text-sm">
                      {formatRelativeTime(payer.lastPaid)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Payer</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Tx</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profile.transfers.slice(0, 20).map((t, i) => (
                  <TableRow key={`${t.transactionHash}-${t.logIndex}-${i}`}>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatRelativeTime(t.timestamp)}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/agents/${t.from}`}
                        className="font-mono text-xs hover:underline text-primary"
                      >
                        {shorten(t.from)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono">${formatUSDCE(t.value)}</TableCell>
                    <TableCell>
                      <Link
                        href={`/tx/${t.transactionHash}`}
                        className="font-mono text-xs hover:underline text-primary"
                      >
                        {shorten(t.transactionHash)}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
