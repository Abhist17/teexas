import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages are static; server code is the test-SOL faucet (app/api/faucet) and
  // the share-card renderer (app/api/card), whose fonts live next to it.
  images: { unoptimized: true },
  outputFileTracingIncludes: { "/api/card": ["./src/app/api/card/fonts/**"], "/api/pcard": ["./src/app/api/card/fonts/**"] },
  reactStrictMode: true,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Nobody can frame the table to trick clicks.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
