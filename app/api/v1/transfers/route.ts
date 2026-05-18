import { NextResponse } from "next/server";
import { getRecentTransfers, get24hAggregates } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get("limit")) || 10, 100);

  try {
    const [transfers, aggregates] = await Promise.all([
      getRecentTransfers(limit),
      get24hAggregates(),
    ]);

    return NextResponse.json(
      {
        data: transfers,
        meta: {
          limit,
          count: transfers.length,
          aggregates: {
            txCount24h: aggregates.txCount,
            volume24h: aggregates.volume.toString(),
            activeAgents24h: aggregates.agents,
            activeServices24h: aggregates.services,
          },
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30",
          "X-RateLimit-Limit": "60",
          "X-RateLimit-Remaining": "59",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch transfers", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
