"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NETWORK } from "@/lib/config";
import { Wordmark } from "../brand/Wordmark";
import { WalletButton } from "./WalletModal";

const LINKS = [
  { href: "/lobby", label: "Card Room" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/#how", label: "How it works" },
  { href: "/#proof", label: "Proof" },
];

export function Nav({ tone = "paper" }: { tone?: "paper" | "night" }) {
  const path = usePathname();
  const night = tone === "night";
  return (
    <header className={`relative z-30 ${night ? "text-paper" : "text-ink"}`}>
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 h-[60px] sm:h-[76px] flex items-center gap-3 sm:gap-6">
        <Wordmark tone={night ? "paper" : "ink"} />
        <nav className="ml-auto hidden md:flex items-center gap-5 lg:gap-7">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`t-label !text-[14px] whitespace-nowrap transition-colors ${night ? "hover:text-brass-light" : "hover:text-seal"} ${path === l.href ? "text-seal" : ""}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <span
          className={`hidden sm:inline-flex md:hidden lg:inline-flex items-center gap-1.5 t-label !text-[12px] capitalize ${
            night ? "text-paper/70" : "text-ink-soft"
          }`}
          title="Solana cluster this build talks to"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-live" />
          {NETWORK}
        </span>
        {/* Not needed in a game or in the card room itself. */}
        {path === "/table" || path === "/lobby" ? (
          <span className="md:hidden ml-auto" />
        ) : (
          // The smallest phones have room for the logo and the wallet only.
          <Link href="/lobby" className={`md:hidden max-[359px]:invisible max-[359px]:w-0 max-[359px]:!p-0 ml-auto t-label border px-2.5 py-2 ${night ? "border-paper/40" : "border-ink"}`}>
            Play
          </Link>
        )}
        <div className="md:ml-0">
          <WalletButton tone={tone} />
        </div>
      </div>
    </header>
  );
}
