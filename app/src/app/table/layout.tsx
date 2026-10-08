import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Table",
  description: "A live Teexas table. Your cards are readable only by you; the deck by no one.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
