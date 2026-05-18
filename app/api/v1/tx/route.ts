import { NextResponse } from "next/server";
import { getTransactionEvents } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const hash = searchParams.get("hash");

  if (!hash || !/^0x[a-fA-F0-9]{64}$/.test(hash)) {
    return NextResponse.json(
      { error: "Invalid transaction hash. Expected 0x + 64 hex chars.", code: "INVALID_INPUT" },
      { status: 400 }
    );
  }

  try {
    const tx = await getTransactionEvents(hash);

    if (!tx.from && tx.events.length === 0 && tx.bridgeEvents.length === 0) {
      return NextResponse.json(
        { error: "Transaction not found", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        data: {
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          value: tx.value,
          blockNumber: tx.blockNumber,
          timestamp: tx.timestamp,
          gas: tx.gas,
          gasPrice: tx.gasPrice,
          status: tx.status,
          events: tx.events.map((e) => ({
            from: e.from,
            to: e.to,
            value: e.value,
            blockNumber: e.blockNumber,
            timestamp: e.timestamp,
            transactionHash: e.transactionHash,
          })),
          bridgeEvents: tx.bridgeEvents.map((b) => ({
            transferId: b.transferId,
            direction: b.direction,
            amount: b.amount,
            status: b.status,
          })),
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch transaction", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
