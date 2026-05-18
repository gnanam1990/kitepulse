import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getBridgeActivity } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime } from "@/lib/utils";
import type { BridgeTransfer } from "@/lib/queries";
import Link from "next/link";

export const metadata = {
  title: "Bridges — KitePulse",
  description: "Cross-chain transfers between Avalanche and Kite via Lucid",
};

interface PageProps {
  searchParams: Promise<{ window?: string }>;
}

export default async function BridgesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const window = (params.window === "7d" ? "7d" : "24h") as "24h" | "7d";

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bridges</h1>
        <p className="text-muted-foreground mt-1">
          Cross-chain transfers between Avalanche and Kite via Lucid
        </p>
      </div>

      <Suspense fallback={<BridgeSkeleton />} key={window}>
        <BridgeContent window={window} />
      </Suspense>
    </div>
  );
}

async function BridgeContent({ window }: { window: "24h" | "7d" }) {
  const bridges = await getBridgeActivity(window, 100);

  const volumeIn = bridges
    .filter((b) => b.direction === "in")
    .reduce((sum, b) => sum + BigInt(b.amount), BigInt(0));
  const volumeOut = bridges
    .filter((b) => b.direction === "out")
    .reduce((sum, b) => sum + BigInt(b.amount), BigInt(0));
  const uniqueUsers = new Set([
    ...bridges.map((b) => b.sender.toLowerCase()),
    ...bridges.map((b) => b.recipient.toLowerCase()),
  ]).size;
  const completed = bridges.filter((b) => b.status === "executed").length;
  const completionRate = bridges.length > 0 ? (completed / bridges.length) * 100 : 0;

  const windowLabel = window === "24h" ? "24 hours" : "7 days";

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Volume In ({windowLabel})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(volumeIn)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Volume Out ({windowLabel})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">${formatUSDCE(volumeOut)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Active Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{uniqueUsers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Completion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{completionRate.toFixed(0)}%</div>
          </CardContent>
        </Card>
      </div>

      {bridges.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No bridge activity in the last {windowLabel}. Bridges between Avalanche and Kite may be
          quiet —{" "}
          <Link href={`/bridges?window=${window === "24h" ? "7d" : "24h"}`} className="underline">
            view 7-day window
          </Link>
          .
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Recent Bridges</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Sender</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bridges.map((bridge) => (
                  <BridgeRow key={bridge.transferId} bridge={bridge} />
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function BridgeRow({ bridge }: { bridge: BridgeTransfer }) {
  const statusVariant =
    bridge.status === "executed"
      ? "default"
      : bridge.status === "received"
        ? "secondary"
        : bridge.status === "relayed"
          ? "outline"
          : "outline";

  return (
    <TableRow>
      <TableCell className="text-sm text-muted-foreground">
        {bridge.timestamp ? formatRelativeTime(bridge.timestamp) : "N/A"}
      </TableCell>
      <TableCell>
        <Badge variant={bridge.direction === "in" ? "default" : "secondary"}>
          {bridge.direction === "in" ? "→ In" : "← Out"}
        </Badge>
      </TableCell>
      <TableCell className="font-mono text-sm">{shorten(bridge.sender)}</TableCell>
      <TableCell className="font-mono text-sm">{shorten(bridge.recipient)}</TableCell>
      <TableCell className="text-right font-mono">${formatUSDCE(bridge.amount)}</TableCell>
      <TableCell>
        <Badge variant={statusVariant}>{bridge.status}</Badge>
      </TableCell>
    </TableRow>
  );
}

function BridgeSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
