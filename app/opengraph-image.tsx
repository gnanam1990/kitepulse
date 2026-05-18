import { ImageResponse } from "next/og";

export const runtime = "edge";
export const revalidate = 300;

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)",
          color: "white",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <div style={{ fontSize: "64px", fontWeight: 700 }}>KitePulse</div>
        </div>
        <div
          style={{
            fontSize: "28px",
            color: "#a0a0a0",
            textAlign: "center",
            maxWidth: "800px",
          }}
        >
          Real-time public dashboard for Kite Mainnet
        </div>
        <div
          style={{
            display: "flex",
            gap: "32px",
            marginTop: "40px",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "20px", color: "#888" }}>Agentic Economy</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "20px", color: "#888" }}>Live Activity</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "20px", color: "#888" }}>Leaderboards</div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
