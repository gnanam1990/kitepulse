import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Ask route reads the committed mainnet snapshot from disk at runtime.
  outputFileTracingIncludes: {
    "/api/ask": ["./fixtures/kite-mainnet-snapshot.json"],
  },
};

export default nextConfig;
