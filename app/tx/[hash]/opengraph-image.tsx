import { ImageResponse } from "next/og";
import { getTransactionEvents } from "@/lib/queries";
import { shorten, formatUSDCE } from "@/lib/utils";

export const runtime = "edge";
export const revalidate = 300;

export default async function TxOGImage({
  params,
}: {
  params: Promise<{ hash: string }>;
}) {
  const { hash } = await params;

  let from = "";
  let to = "";
  let value = "0";
  let status = "unknown";

  try {
    if (/^0x[a-fA-F0-9]{64}$/.test(hash)) {
      const tx = await getTransactionEvents(hash);
      from = tx.from ? shorten(tx.from, 6) : "N/A";
      to = tx.to ? shorten(tx.to, 6) : "N/A";
      value = tx.value ? formatUSDCE(tx.value) : "0";
      status = tx.status;
    }
  } catch {
    // Use defaults
  }

  const statusColor =
    status === "success" ? "#22c55e" : status === "failed" ? "#ef4444" : "#888";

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
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "8px" }}>
          <div style={{ fontSize: "24px", color: "#888" }}>KitePulse — Transaction</div>
          <div
            style={{
              fontSize: "18px",
              color: statusColor,
              border: `1px solid ${statusColor}`,
              borderRadius: "6px",
              padding: "2px 12px",
            }}
          >
            {status}
          </div>
        </div>
        <div style={{ fontSize: "36px", fontWeight: 700, fontFamily: "monospace" }}>
          {shorten(hash, 10)}
        </div>
        <div style={{ display: "flex", gap: "48px", marginTop: "32px" }}>
          <div>
            <div style={{ fontSize: "18px", color: "#888" }}>From</div>
            <div style={{ fontSize: "24px", fontFamily: "monospace" }}>{from}</div>
          </div>
          <div>
            <div style={{ fontSize: "18px", color: "#888" }}>To</div>
            <div style={{ fontSize: "24px", fontFamily: "monospace" }}>{to}</div>
          </div>
          <div>
            <div style={{ fontSize: "18px", color: "#888" }}>Value</div>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>${value}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
