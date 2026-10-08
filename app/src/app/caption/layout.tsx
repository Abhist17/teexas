import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Asset",
  // Internal pages used to render images and video captions.
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
