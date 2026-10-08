import type { MetadataRoute } from "next";

const SITE = "https://teexas.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/lobby", "/leaderboard", "/pitch"].map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: path === "/leaderboard" ? "hourly" : "weekly",
    priority: path === "" ? 1 : 0.7,
  }));
}
