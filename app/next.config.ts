import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are static; the only server code is the test-SOL faucet (app/api/faucet).
  images: { unoptimized: true },
  reactStrictMode: true,
  devIndicators: false,
};

export default nextConfig;
