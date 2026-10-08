import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pitch deck",
  description: "Teexas Hold'em: trustless poker dealt inside a MagicBlock Private Ephemeral Rollup.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
