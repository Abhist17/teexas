import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Big_Shoulders_Inline, Big_Shoulders_Stencil, IBM_Plex_Mono, Newsreader } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const shoulders = Big_Shoulders({ subsets: ["latin"], variable: "--font-shoulders", axes: ["opsz"] });
const shouldersInline = Big_Shoulders_Inline({ subsets: ["latin"], variable: "--font-shoulders-inline", axes: ["opsz"] });
const shouldersStencil = Big_Shoulders_Stencil({ subsets: ["latin"], variable: "--font-shoulders-stencil", axes: ["opsz"] });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", style: ["normal", "italic"], axes: ["opsz"] });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-plex-mono", weight: ["400", "500", "600"] });

// Vercel exposes the production domain at build time; social cards need absolute URLs.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Teexas Hold'em — the dealer can't see your cards",
  description:
    "Trustless No-Limit Hold'em on Solana. Cards are dealt inside a MagicBlock Private Ephemeral Rollup: nobody — not the players, not the house — can see what they shouldn't.",
  icons: { icon: "/favicon.svg", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Teexas", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Teexas Hold'em",
    description: "Poker where nobody can see your cards. Not even the house.",
    images: ["/og.png"],
  },
  twitter: { card: "summary_large_image", site: "@teexas_", creator: "@teexas_", images: ["/og.png"] },
};

export const viewport: Viewport = {
  themeColor: "#eee6d3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${shoulders.variable} ${shouldersInline.variable} ${shouldersStencil.variable} ${newsreader.variable} ${plexMono.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
