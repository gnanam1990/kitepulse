import { NextResponse } from "next/server";
import { getBridgeActivity } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const window = (searchParams.get("window") === "7d" ? "7d" : "24h") as "24h" | "7d";
  const limit = Math.min(Number(searchParams.get("limit")) || 100, 500);

  try {
    const bridges = await getBridgeActivity(window, limit);

    const volumeIn = bridges
      .filter((b) => b.direction === "in")
      .reduce((sum, b) => sum + BigInt(b.amount), BigInt(0));
    const volumeOut = bridges
      .filter((b) => b.direction === "out")
      .reduce((sum, b) => sum + BigInt(b.amount), BigInt(0));
    const completed = bridges.filter((b) => b.status === "executed").length;

    return NextResponse.json(
      {
        data: bridges.map((b) => ({
          transferId: b.transferId,
          direction: b.direction,
          sender: b.sender,
          recipient: b.recipient,
          amount: b.amount,
          status: b.status,
          timestamp: b.timestamp,
        })),
        meta: {
          window,
          count: bridges.length,
          volumeIn: volumeIn.toString(),
          volumeOut: volumeOut.toString(),
          completionRate: bridges.length > 0 ? (completed / bridges.length) * 100 : 0,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch bridge activity", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
