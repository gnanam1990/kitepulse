import { NextResponse } from "next/server";
import { getAgentLeaderboard, getAgentProfile } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get("address");
  const window = (searchParams.get("window") === "7d" ? "7d" : "24h") as "24h" | "7d";
  const sortBy = (searchParams.get("sort") === "txCount" ? "txCount" : "spend") as "spend" | "txCount";
  const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);

  try {
    if (address) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        return NextResponse.json(
          { error: "Invalid address format", code: "INVALID_INPUT" },
          { status: 400 }
        );
      }

      const profile = await getAgentProfile(address);
      return NextResponse.json(
        {
          data: {
            address: profile.address,
            totalSpent: profile.totalSpent.toString(),
            txCount: profile.txCount,
            servicesPaid: profile.servicesPaid,
            firstSeen: profile.firstSeen,
            recentTransfers: profile.transfers.slice(0, 20).map((t) => ({
              from: t.from,
              to: t.to,
              value: t.value,
              blockNumber: t.blockNumber,
              timestamp: t.timestamp,
              transactionHash: t.transactionHash,
            })),
          },
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
          },
        }
      );
    }

    const agents = await getAgentLeaderboard(window, sortBy, limit);
    return NextResponse.json(
      {
        data: agents.map((a) => ({
          address: a.address,
          txCount: a.txCount,
          totalSpent: a.totalSpent.toString(),
          servicesUsed: a.servicesUsed,
          lastActive: a.lastActive,
        })),
        meta: { window, sort: sortBy, limit, count: agents.length },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch agents", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
