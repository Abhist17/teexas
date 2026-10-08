import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/og", "/x-assets", "/caption", "/api/"] },
    sitemap: "https://teexas.vercel.app/sitemap.xml",
  };
}
