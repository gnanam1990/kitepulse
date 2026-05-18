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
import { getAgentProfile } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime, formatNumber } from "@/lib/utils";
import { CopyButton } from "@/components/copy-button";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Agent ${shorten(id)} — KitePulse`,
  };
}

export default async function AgentProfilePage({ params }: PageProps) {
  const { id } = await params;

  if (id.startsWith("agent_")) {
    return (
      <div className="container max-w-screen-2xl py-6">
        <div className="text-center py-12 text-muted-foreground">
          Agent passport profiles are coming in v0.2. Currently only address-based profiles are
          supported.
        </div>
      </div>
    );
  }

  if (!/^0x[a-fA-F0-9]{40}$/.test(id)) {
    notFound();
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <Suspense fallback={<ProfileSkeleton />}>
        <AgentProfileContent address={id} />
      </Suspense>
    </div>
  );
}

async function AgentProfileContent({ address }: { address: string }) {
  const profile = await getAgentProfile(address);

  if (profile.txCount === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No spending activity from this address. It may be a service or an inactive wallet.{" "}
        <Link href={`/services/${address}`} className="underline">
          View as service
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Agent</h1>
        <code className="text-lg font-mono bg-muted px-3 py-1 rounded">{shorten(address)}</code>
        <CopyButton text={address} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Spent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(profile.totalSpent)}</div>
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
            <CardTitle className="text-sm text-muted-foreground">Services Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{profile.servicesPaid}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">First Seen</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {profile.firstSeen ? formatRelativeTime(profile.firstSeen) : "N/A"}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Service</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Block</TableHead>
                <TableHead>Tx Hash</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profile.transfers.map((t, i) => (
                <TableRow key={`${t.transactionHash}-${t.logIndex}-${i}`}>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatRelativeTime(t.timestamp)}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/services/${t.to}`}
                      className="font-mono text-sm hover:underline text-primary"
                    >
                      {shorten(t.to)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-mono">${formatUSDCE(t.value)}</TableCell>
                  <TableCell className="text-right font-mono text-muted-foreground">
                    #{t.blockNumber}
                  </TableCell>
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
