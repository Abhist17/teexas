import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Teexas Hold'em",
    short_name: "Teexas",
    description: "Trustless No-Limit Hold'em. Cards dealt inside a MagicBlock Private Ephemeral Rollup.",
    start_url: "/lobby",
    display: "standalone",
    orientation: "portrait",
    background_color: "#04170f",
    theme_color: "#04170f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
