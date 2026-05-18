import { Suspense } from "react";
import { notFound } from "next/navigation";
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
import { getTransactionEvents } from "@/lib/queries";
import { shorten, formatUSDCE, formatRelativeTime, formatNumber } from "@/lib/utils";
import { CopyButton } from "@/components/copy-button";
import Link from "next/link";

interface PageProps {
  params: Promise<{ hash: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { hash } = await params;
  return {
    title: `Tx ${shorten(hash)} — KitePulse`,
  };
}

export default async function TransactionPage({ params }: PageProps) {
  const { hash } = await params;

  if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
    notFound();
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <Suspense fallback={<TxSkeleton />}>
        <TransactionContent hash={hash} />
      </Suspense>
    </div>
  );
}

async function TransactionContent({ hash }: { hash: string }) {
  const tx = await getTransactionEvents(hash);

  if (!tx.from && tx.events.length === 0 && tx.bridgeEvents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Transaction not found. It may be very recent (not yet indexed) or invalid.
      </div>
    );
  }

  const statusVariant =
    tx.status === "success" ? "default" : tx.status === "failed" ? "destructive" : "outline";

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Transaction</h1>
        <code className="text-sm font-mono bg-muted px-3 py-1 rounded">{shorten(hash, 8)}</code>
        <CopyButton text={hash} />
        <Badge variant={statusVariant}>{tx.status}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <DetailRow label="Hash" value={hash} mono full />
            {tx.from && <DetailRow label="From" value={shorten(tx.from)} mono link={`/agents/${tx.from}`} />}
            {tx.to && <DetailRow label="To" value={shorten(tx.to)} mono link={`/services/${tx.to}`} />}
            {tx.value && <DetailRow label="Value" value={`$${formatUSDCE(tx.value)}`} />}
            {tx.blockNumber && <DetailRow label="Block" value={`#${tx.blockNumber}`} mono />}
            {tx.timestamp && <DetailRow label="Time" value={formatRelativeTime(tx.timestamp)} />}
            {tx.gas && <DetailRow label="Gas Used" value={formatNumber(Number(tx.gas))} mono />}
            {tx.gasPrice && <DetailRow label="Gas Price" value={`${tx.gasPrice} wei`} mono />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Events</CardTitle>
          </CardHeader>
          <CardContent>
            {tx.events.length === 0 && tx.bridgeEvents.length === 0 ? (
              <div className="text-muted-foreground text-sm">No decoded events found.</div>
            ) : (
              <div className="space-y-4">
                {tx.events.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium mb-2">USDC.e Transfers</h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>From</TableHead>
                          <TableHead>To</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tx.events.map((e, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-mono text-xs">
                              <Link href={`/agents/${e.from}`} className="hover:underline text-primary">
                                {shorten(e.from)}
                              </Link>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              <Link href={`/services/${e.to}`} className="hover:underline text-primary">
                                {shorten(e.to)}
                              </Link>
                            </TableCell>
                            <TableCell className="text-right font-mono">${formatUSDCE(e.value)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {tx.bridgeEvents.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium mb-2">Bridge Transfers</h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Direction</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tx.bridgeEvents.map((b, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <Badge variant={b.direction === "in" ? "default" : "secondary"}>
                                {b.direction === "in" ? "Inbound" : "Outbound"}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono">${formatUSDCE(b.amount)}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{b.status}</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function DetailRow({
  label,
  value,
  mono,
  full,
  link,
}: {
  label: string;
  value: string;
  mono?: boolean;
  full?: boolean;
  link?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      {link ? (
        <Link href={link} className={`text-sm ${mono ? "font-mono" : ""} hover:underline text-primary truncate`}>
          {value}
        </Link>
      ) : (
        <span className={`text-sm ${mono ? "font-mono" : ""} ${full ? "break-all" : "truncate"}`}>
          {value}
        </span>
      )}
    </div>
  );
}

function TxSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-24" />
          </CardHeader>
          <CardContent className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex justify-between">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-24" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
