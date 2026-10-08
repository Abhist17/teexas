import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Every Teexas result, written on Solana by the program itself when a table settles.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
