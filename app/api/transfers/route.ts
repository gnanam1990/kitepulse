import { NextResponse } from "next/server";
import { getRecentTransfers } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get("limit")) || 5;

  try {
    const transfers = await getRecentTransfers(limit);
    return NextResponse.json(transfers);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch transfers" },
      { status: 502 }
    );
  }
}
