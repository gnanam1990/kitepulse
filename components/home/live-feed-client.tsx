"use client";

import { useState, useEffect, useCallback } from "react";
import type { TransferEvent } from "@/lib/queries";
import { TransferRow } from "./live-feed";

interface LiveFeedClientProps {
  initialTransfers: TransferEvent[];
}

export function LiveFeedClient({ initialTransfers }: LiveFeedClientProps) {
  const [transfers, setTransfers] = useState<TransferEvent[]>(initialTransfers);

  const refreshTransfers = useCallback(async () => {
    try {
      const res = await fetch("/api/transfers?limit=5");
      if (res.ok) {
        const data = await res.json();
        setTransfers(data);
      }
    } catch {
      // Silently fail — keep showing stale data
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(refreshTransfers, 5000);
    return () => clearInterval(interval);
  }, [refreshTransfers]);

  return (
    <div className="space-y-0">
      {transfers.map((transfer, i) => (
        <TransferRow
          key={`${transfer.transactionHash}-${transfer.logIndex}-${i}`}
          transfer={transfer}
        />
      ))}
      {transfers.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No recent transfers
        </div>
      )}
    </div>
  );
}
