import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Card room",
  description: "Open a table, join friends with an invite link, or warm up against five house robots. Cards are dealt inside a TEE on Solana.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
