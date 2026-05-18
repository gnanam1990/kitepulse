import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRelativeTime, shorten, formatUSDCE } from "@/lib/utils";
import type { TransferEvent } from "@/lib/queries";
import { LiveFeedClient } from "./live-feed-client";

interface LiveFeedProps {
  initialTransfers: TransferEvent[];
}

export function LiveFeed({ initialTransfers }: LiveFeedProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Recent Activity</CardTitle>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
          </span>
          <span className="text-xs text-muted-foreground">Live</span>
        </div>
      </CardHeader>
      <CardContent>
        <LiveFeedClient initialTransfers={initialTransfers} />
      </CardContent>
    </Card>
  );
}

export function TransferRow({ transfer }: { transfer: TransferEvent }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border/50 last:border-0 animate-in fade-in slide-in-from-top-1 duration-300">
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground font-mono text-xs w-16">
          {formatRelativeTime(transfer.timestamp)}
        </span>
        <span className="font-mono text-xs">{shorten(transfer.from)}</span>
        <span className="text-muted-foreground">→</span>
        <span className="font-mono text-xs">{shorten(transfer.to)}</span>
      </div>
      <div className="flex items-center gap-4 text-sm">
        <span className="font-mono">${formatUSDCE(transfer.value)}</span>
        <span className="text-muted-foreground text-xs font-mono">
          #{transfer.blockNumber}
        </span>
      </div>
    </div>
  );
}
