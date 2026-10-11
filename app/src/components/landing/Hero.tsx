"use client";

import { currentFreeroll } from "@teexas/sdk";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "@/lib/config";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { Rosette } from "../brand/Rosette";
import { Seal } from "../brand/Seal";
import { Stop } from "../brand/Stop";

/** People at tables right now (null while loading). */
export type Live = { players: number; tables: number } | null;

export function Hero({ live = null }: { live?: Live }) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const fr = currentFreeroll(now ?? 0, FREEROLL_TIME);
  const when = now ? freerollWhen(fr.startsAt, now) : null;
  return (
    <section className="relative mx-auto max-w-[1360px] px-4 sm:px-8 pt-6 sm:pt-10 pb-16 sm:pb-24">
      <div className="t-label text-ink-faint">Trustless Texas Hold&apos;em on Solana</div>

      {/* Phones: headline, the hand, then the pitch. Desktop: the hand sits beside both. */}
      <div className="mt-8 grid grid-cols-12 gap-y-12 lg:gap-y-0 lg:gap-x-8">
        <div className="col-span-12 lg:col-span-7 lg:row-start-1">
          {/* CSS entrance: visible on first paint, before any script runs. */}
          <h1 className="t-inline text-[clamp(64px,12.4vw,176px)] rise">
            Nobody
            <br />
            sees your
            <br />
            cards<Stop />
          </h1>
          <p className="font-serif italic font-medium text-seal text-[clamp(30px,4.2vw,58px)] leading-[1.05] mt-5 tracking-[-0.01em] rise rise-late">
            Not even the house.
          </p>
        </div>

        <div className="col-span-12 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 lg:self-start lg:mt-10 flex justify-center">
          <figure className="relative w-[min(92vw,560px)] aspect-square flex items-center justify-center">
            <Rosette seed="hero" variant="lace" className="absolute inset-0 w-full h-full text-note spin-slow" opacity={0.6} />
            <Rosette seed="hero-ring" variant="ring" className="absolute inset-[-4%] w-[108%] h-[108%] text-seal/40 spin-slower" />
            {/* A real hand, playing: cut from the film, silent, on loop. */}
            <div className="relative w-[94%] -rotate-[3deg] transition-transform duration-700 hover:rotate-0">
              <div className="bg-ink border-2 border-brass-light/80 p-1.5 sm:p-2 shadow-[0_40px_80px_-28px_rgba(23,20,15,.85),8px_10px_0_var(--color-ink)]">
                <div className="border border-brass-light/30">
                  {reduce ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/hero-hand.jpg" alt="A hand at a Teexas table: the flush wins at showdown." width={800} height={618} className="block w-full h-auto" />
                  ) : (
                    <video
                      src="/hero-hand.mp4"
                      poster="/hero-hand.jpg"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="auto"
                      aria-label="A hand at a Teexas table: dealt, bet, the river, and a flush wins at showdown."
                      className="block w-full h-auto"
                    />
                  )}
                </div>
                <figcaption className="flex items-center justify-between gap-3 px-1 pt-2 pb-0.5 t-label !text-[10px] text-paper/70">
                  <span className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4caf7d]" />A real hand · dealt inside the TEE
                  </span>
                  <span className="hidden sm:inline text-brass-light">Intel TDX</span>
                </figcaption>
              </div>
              <Seal word="SEALED" className="absolute -right-5 -bottom-10 sm:-right-8 sm:-bottom-12 w-[96px] h-[96px] sm:w-[120px] sm:h-[120px] pointer-events-none" />
            </div>
          </figure>
        </div>

        <div className="col-span-12 lg:col-span-7 lg:row-start-2">
          <p className="lg:mt-8 max-w-[36ch] text-[21px] leading-[1.35] text-ink-soft">
            Teexas is No-Limit Hold&apos;em dealt inside a hardware-sealed vault on Solana. Your hole cards are encrypted
            to you alone. The deck is encrypted to <em>no one</em>. Every shuffle is provably random and every pot
            settles on-chain.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4">
            <Link href="/lobby" className="btn btn-ink">
              Take a seat <span aria-hidden>→</span>
            </Link>
            <Link href="/lobby?practice=1" className="btn btn-paper">
              Practice vs. robots
            </Link>
          </div>
          {/* Right now: people at tables, and the next free-roll. */}
          <div className="mt-7 flex flex-wrap gap-2.5">
            {live && live.players > 0 && (
              <Link href="/lobby" className="flex items-center gap-2 t-label !text-[11px] border border-ink/50 bg-paper px-3 py-2 hover:border-ink">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4caf7d] animate-pulse" />
                {live.players} {live.players === 1 ? "player" : "players"} at {live.tables} {live.tables === 1 ? "table" : "tables"} right now
              </Link>
            )}
            {when && (
              <Link href="/lobby" className="flex items-center gap-2 t-label !text-[11px] border border-ink/50 bg-paper px-3 py-2 hover:border-ink">
                <span className="text-seal">♠</span>
                Daily free-roll · {when.day.toLowerCase()} {when.time}
                {now && fr.startsAt > now ? ` · in ${countdown(fr.startsAt - now)}` : ""}
              </Link>
            )}
          </div>
          <dl className="mt-10 grid grid-cols-3 max-w-[520px] border-t border-ink/80">
            {[
              ["~50 ms", "per action"],
              ["0", "gas per hand"],
              ["1", "signature to sit"],
            ].map(([k, v]) => (
              <div key={v} className="pt-3 pr-3 pl-3 first:pl-0 border-r last:border-r-0 border-ink/20">
                <dt className="font-display font-extrabold text-[34px] leading-none">{k}</dt>
                <dd className="t-label text-ink-faint mt-1.5">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export function Marquee() {
  const items = [
    "Dealt inside Intel TDX",
    "Shuffled by MagicBlock VRF",
    "Settled on Solana",
    "~50 ms per action",
    "No wallet popups mid-hand",
    "Folded hands are never revealed",
    "The deck is readable by no one",
  ];
  const row = (
    <div className="flex shrink-0 items-center">
      {items.map((t) => (
        <span key={t} className="flex items-center gap-6 pr-6 t-label !text-[13px] !tracking-[0.18em]">
          <span className="text-brass-light">✦</span>
          {t}
        </span>
      ))}
    </div>
  );
  return (
    <div className="bg-navy text-paper overflow-hidden border-y-2 border-ink py-3.5" aria-label={items.join(", ")}>
      <div className="flex w-max marquee">
        {row}
        {row}
      </div>
    </div>
  );
}
