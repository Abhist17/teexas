import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Big_Shoulders_Inline, Newsreader } from "next/font/google";
import localFont from "next/font/local";
import { Providers } from "./providers";
import "./globals.css";

const shoulders = Big_Shoulders({ subsets: ["latin"], variable: "--font-shoulders", axes: ["opsz"] });
const shouldersInline = Big_Shoulders_Inline({ subsets: ["latin"], variable: "--font-shoulders-inline", axes: ["opsz"] });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", style: ["normal", "italic"], axes: ["opsz"] });
// IBM's own files: the Google Fonts build drops the slashed zero, and addresses need 0 and O to look different.
const plexMono = localFont({
  variable: "--font-plex-mono",
  src: [
    { path: "../fonts/IBMPlexMono-Regular-Latin1.woff2", weight: "400" },
    { path: "../fonts/IBMPlexMono-Medium-Latin1.woff2", weight: "500" },
    { path: "../fonts/IBMPlexMono-SemiBold-Latin1.woff2", weight: "600" },
  ],
});

// Vercel exposes the production domain at build time; social cards need absolute URLs.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const PREVIEW = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Two sealed playing cards on an engraved rosette. Nobody sees your cards. Not even the house.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Teexas Hold'em · Nobody sees your cards", template: "%s · Teexas Hold'em" },
  description:
    "Trustless No-Limit Hold'em on Solana. Cards are dealt inside a MagicBlock Private Ephemeral Rollup: nobody — not the players, not the house — can see what they shouldn't.",
  icons: { icon: "/favicon.svg", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Teexas", statusBarStyle: "black-translucent" },
  applicationName: "Teexas Hold'em",
  // No title or description here: Next fills them from each page's own, so a shared lobby link says "Card room".
  openGraph: { type: "website", siteName: "Teexas Hold'em", locale: "en_US", images: [PREVIEW] },
  twitter: { card: "summary_large_image", site: "@teexas_", creator: "@teexas_", images: [PREVIEW] },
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
      className={`${shoulders.variable} ${shouldersInline.variable} ${newsreader.variable} ${plexMono.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
