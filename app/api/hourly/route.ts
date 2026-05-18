import { NextResponse } from "next/server";
import { getHourlyBuckets } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const metric = (searchParams.get("metric") as "txCount" | "volume" | "agents" | "services") || "txCount";

  try {
    const data = await getHourlyBuckets(metric);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch hourly data" },
      { status: 502 }
    );
  }
}
