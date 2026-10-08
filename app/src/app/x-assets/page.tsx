"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { withStops } from "@/components/brand/Stop";
import { GuillocheBand, Rosette } from "@/components/brand/Rosette";
import { Seal } from "@/components/brand/Seal";
import { PlayingCard } from "@/components/cards/PlayingCard";

/** Social assets rendered at exact pixel sizes: /x-assets?kind=pfp | banner | post */
function Assets() {
  const kind = useSearchParams().get("kind") ?? "pfp";
  if (kind === "pfp") {
    return (
      <div className="w-[400px] h-[400px] relative bg-ink flex items-center justify-center overflow-hidden">
        <Rosette seed="pfp" variant="ring" className="absolute inset-[14px] w-[372px] h-[372px] text-brass-light/45" />
        <LogoMark className="relative w-[230px] h-[230px]" />
      </div>
    );
  }
  if (kind === "banner") {
    return (
      <div className="w-[1500px] h-[500px] relative paper overflow-hidden">
        <Rosette seed="hero" variant="lace" className="absolute -left-[120px] -top-[160px] w-[640px] h-[640px] text-note/50" />
        <Rosette seed="hero-ring" variant="ring" className="absolute -left-[150px] -top-[190px] w-[700px] h-[700px] text-seal/30" />
        <div className="absolute left-[330px] top-[120px] flex" style={{ transform: "scale(0.82)" }}>
          <div style={{ transform: "rotate(-9deg) translateX(18px)" }}>
            <PlayingCard card={null} size="xl" backSeed="hero-a" />
          </div>
          <div style={{ transform: "rotate(7deg) translateX(-18px) translateY(10px)" }}>
            <PlayingCard card={null} size="xl" backSeed="hero-b" />
          </div>
          <Seal word="SEALED" className="absolute -right-16 -bottom-14 w-[150px] h-[150px]" />
        </div>
        <div className="absolute right-[90px] top-[70px] w-[760px]">
          <div className="flex items-center gap-3 t-label text-ink-faint">
            <LogoMark className="w-8 h-8" />
            <span>Teexas Hold&apos;em · live on Solana devnet</span>
          </div>
          <h1 className="t-inline text-[104px] leading-[0.88] mt-4">{withStops("Nobody sees your cards.")}</h1>
          <p className="font-serif italic font-medium text-seal text-[58px] leading-[1.05] mt-4">Not even the house.</p>
          <GuillocheBand className="w-[420px] h-6 text-note/60 mt-6" waves={26} lines={5} />
          <p className="mt-4 text-[22px] text-ink-soft">Texas Hold&apos;em dealt inside a MagicBlock TEE · VRF shuffles · paid by Solana</p>
        </div>
      </div>
    );
  }
  // 1200×675 announcement card
  return (
    <div className="w-[1200px] h-[675px] relative night text-paper overflow-hidden flex items-center">
      <Rosette seed="post" variant="lace" className="absolute -right-[200px] top-1/2 -translate-y-1/2 w-[820px] h-[820px] text-brass-light/20" />
      <div className="absolute inset-[22px] border border-paper/20" />
      <div className="relative pl-[90px] w-[760px]">
        <div className="flex items-center gap-3 t-label text-brass-light">
          <LogoMark className="w-9 h-9" />
          <span>Teexas Hold&apos;em</span>
        </div>
        <h1 className="t-inline text-[96px] leading-[0.9] mt-6">{withStops("Go ahead. Try to peek.")}</h1>
        <p className="mt-6 text-[28px] text-paper/80 leading-snug">
          Poker where the dealer is a hardware-sealed vault. Your cards are readable by you alone; the deck by no one.
        </p>
        <p className="mt-6 t-display text-seal text-[40px]">Access denied.</p>
      </div>
    </div>
  );
}

export default function XAssets() {
  return (
    <Suspense>
      <Assets />
    </Suspense>
  );
}
