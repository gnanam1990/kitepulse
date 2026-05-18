import { NextResponse } from "next/server";
import { getServiceLeaderboard, getServiceProfile } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get("address");
  const window = (searchParams.get("window") === "7d" ? "7d" : "24h") as "24h" | "7d";
  const sortBy = (searchParams.get("sort") === "uniquePayers" ? "uniquePayers" : "revenue") as "revenue" | "uniquePayers";
  const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);

  try {
    if (address) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        return NextResponse.json(
          { error: "Invalid address format", code: "INVALID_INPUT" },
          { status: 400 }
        );
      }

      const profile = await getServiceProfile(address);
      return NextResponse.json(
        {
          data: {
            address: profile.address,
            revenue: profile.revenue.toString(),
            txCount: profile.txCount,
            uniquePayers: profile.uniquePayers,
            firstEarned: profile.firstEarned,
            topPayers: profile.topPayers.map((p) => ({
              address: p.address,
              totalPaid: p.totalPaid.toString(),
              lastPaid: p.lastPaid,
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

    const services = await getServiceLeaderboard(window, sortBy, limit);
    return NextResponse.json(
      {
        data: services.map((s) => ({
          address: s.address,
          revenue: s.revenue.toString(),
          uniquePayers: s.uniquePayers,
          txCount: s.txCount,
          lastPaid: s.lastPaid,
        })),
        meta: { window, sort: sortBy, limit, count: services.length },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch services", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
