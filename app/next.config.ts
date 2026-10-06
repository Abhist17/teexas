import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully static: the app talks to Solana and the TEE rollup straight from the browser.
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  devIndicators: false,
};

export default nextConfig;
