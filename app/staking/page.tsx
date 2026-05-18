import { Suspense } from "react";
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
import { getValidators, getDelegators } from "@/lib/queries";
import { shorten, formatKite, formatRelativeTime, bipsToPercent, formatDuration } from "@/lib/utils";
import Link from "next/link";

export const metadata = {
  title: "Staking — KitePulse",
  description: "Network security and delegation on Kite Mainnet",
};

export default async function StakingPage() {
  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Staking</h1>
        <p className="text-muted-foreground mt-1">
          Network security and delegation on Kite Mainnet
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Suspense fallback={<StakingSkeleton />}>
          <ValidatorsSection />
        </Suspense>
        <Suspense fallback={<StakingSkeleton />}>
          <DelegatorsSection />
        </Suspense>
      </div>
    </div>
  );
}

async function ValidatorsSection() {
  const validators = await getValidators(100);

  const totalStake = validators.reduce((sum, v) => sum + BigInt(v.stakeAmount), BigInt(0));
  const avgFee =
    validators.length > 0
      ? validators.reduce((sum, v) => sum + v.delegationFeeBips, 0) / validators.length
      : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Validators</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-muted-foreground">Total</div>
            <div className="text-xl font-bold font-mono">{validators.length}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Total Staked</div>
            <div className="text-xl font-bold font-mono">{formatKite(totalStake)} KITE</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Avg Fee</div>
            <div className="text-xl font-bold font-mono">{bipsToPercent(avgFee)}</div>
          </div>
        </div>

        {validators.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No validators registered yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Rank</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Validator ID</TableHead>
                <TableHead className="text-right">Stake</TableHead>
                <TableHead className="text-right">Fee</TableHead>
                <TableHead className="text-right">Min Duration</TableHead>
                <TableHead className="text-right">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {validators.map((v, i) => (
                <TableRow key={v.validatorId}>
                  <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                  <TableCell className="font-mono text-sm">{shorten(v.owner)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{v.validatorId}</TableCell>
                  <TableCell className="text-right font-mono">{formatKite(v.stakeAmount)}</TableCell>
                  <TableCell className="text-right font-mono">{bipsToPercent(v.delegationFeeBips)}</TableCell>
                  <TableCell className="text-right font-mono">{formatDuration(v.minStakeDuration)}</TableCell>
                  <TableCell className="text-right text-muted-foreground text-sm">
                    {formatRelativeTime(v.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

async function DelegatorsSection() {
  const delegators = await getDelegators(100);

  const totalDelegated = delegators.reduce((sum, d) => sum + BigInt(d.stakeAmount), BigInt(0));
  const avgDelegation = delegators.length > 0 ? totalDelegated / BigInt(delegators.length) : BigInt(0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Delegators</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-muted-foreground">Total</div>
            <div className="text-xl font-bold font-mono">{delegators.length}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Total Delegated</div>
            <div className="text-xl font-bold font-mono">{formatKite(totalDelegated)} KITE</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Avg Delegation</div>
            <div className="text-xl font-bold font-mono">{formatKite(avgDelegation)} KITE</div>
          </div>
        </div>

        {delegators.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No delegators registered yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Rank</TableHead>
                <TableHead>Delegator</TableHead>
                <TableHead>Validator ID</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {delegators.map((d, i) => (
                <TableRow key={`${d.delegatorAddress}-${d.validatorId}`}>
                  <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                  <TableCell>
                    <Link
                      href={`/agents/${d.delegatorAddress}`}
                      className="font-mono text-sm hover:underline text-primary"
                    >
                      {shorten(d.delegatorAddress)}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{d.validatorId}</TableCell>
                  <TableCell className="text-right font-mono">{formatKite(d.stakeAmount)}</TableCell>
                  <TableCell className="text-right text-muted-foreground text-sm">
                    {formatRelativeTime(d.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function StakingSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-32" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i}>
              <Skeleton className="h-4 w-16 mb-1" />
              <Skeleton className="h-6 w-20" />
            </div>
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
      </CardContent>
    </Card>
  );
}
