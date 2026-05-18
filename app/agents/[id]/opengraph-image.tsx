import { ImageResponse } from "next/og";
import { getAgentProfile } from "@/lib/queries";
import { shorten, formatUSDCE, formatNumber } from "@/lib/utils";

export const runtime = "edge";
export const revalidate = 300;

export default async function AgentOGImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let totalSpent = "0";
  let txCount = 0;

  try {
    if (/^0x[a-fA-F0-9]{40}$/.test(id)) {
      const profile = await getAgentProfile(id);
      totalSpent = formatUSDCE(profile.totalSpent);
      txCount = profile.txCount;
    }
  } catch {
    // Use defaults
  }

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "60px",
          background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)",
          color: "white",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <div style={{ fontSize: "24px", color: "#888", marginBottom: "8px" }}>
          KitePulse — Agent
        </div>
        <div style={{ fontSize: "48px", fontWeight: 700, fontFamily: "monospace" }}>
          {shorten(id, 8)}
        </div>
        <div style={{ display: "flex", gap: "48px", marginTop: "32px" }}>
          <div>
            <div style={{ fontSize: "20px", color: "#888" }}>Total Spent</div>
            <div style={{ fontSize: "36px", fontWeight: 700 }}>${totalSpent}</div>
          </div>
          <div>
            <div style={{ fontSize: "20px", color: "#888" }}>Transactions</div>
            <div style={{ fontSize: "36px", fontWeight: 700 }}>{formatNumber(txCount)}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
