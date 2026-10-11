"use client";

import { currentFreeroll } from "@teexas/sdk";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "@/lib/config";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { Stop } from "../brand/Stop";
import { HeroArt } from "./HeroArt";

/** People at tables right now (null while loading). */
export type Live = { players: number; tables: number } | null;

export function Hero({ live = null }: { live?: Live }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const fr = currentFreeroll(now ?? 0, FREEROLL_TIME);
  const when = now ? freerollWhen(fr.startsAt, now) : null;
  return (
    // The art reaches past the page edge on purpose; clip it there, not at the column.
    <div className="overflow-x-clip">
    <section className="relative mx-auto max-w-[1360px] px-4 sm:px-8 pt-6 pb-16 sm:pb-20">
      <div className="t-label text-ink-faint">Trustless Texas Hold&apos;em on Solana</div>

      <div className="mt-4 grid grid-cols-12 gap-y-12 lg:gap-x-8 items-center">
        <div className="col-span-12 lg:col-span-7 relative z-10">
          {/* CSS entrance: visible on first paint, before any script runs. Sized to fit a laptop screen with the buttons. */}
          <h1 className="t-inline text-[clamp(64px,12.4vw,150px)] lg:text-[clamp(64px,min(9vw,13.5vh),150px)] rise">
            Nobody
            <br />
            sees your
            <br />
            cards<Stop />
          </h1>
          <p className="font-serif italic font-medium text-seal text-[clamp(30px,4.2vw,50px)] lg:text-[clamp(30px,min(3.4vw,5.2vh),50px)] leading-[1.05] mt-3 tracking-[-0.01em] rise rise-late">
            Not even the house.
          </p>
          <p className="mt-4 max-w-[44ch] text-[18px] leading-[1.3] text-ink-soft">
            Teexas is No-Limit Hold&apos;em dealt inside a hardware-sealed vault on Solana. Your hole cards are encrypted
            to <em>you</em> alone. The deck is encrypted to <em>no one</em>. Every shuffle is provably random and every pot
            settles on-chain.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4">
            <Link href="/lobby" className="btn btn-ink">
              Play now <span aria-hidden>→</span>
            </Link>
            <Link href="/lobby?practice=1" className="btn btn-paper">
              Practice vs. bots
            </Link>
          </div>
          {/* Right now: people at tables, and the next free-roll. */}
          <div className="mt-4 flex flex-wrap gap-2.5">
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
          <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 max-w-[760px] border-t border-ink/80">
            {[
              ["~50 ms", "per action"],
              ["0", "gas per hand"],
              ["1", "signature to sit"],
              ["100%", "on-chain settlement"],
            ].map(([k, v], i) => (
              <div
                key={v}
                className={`pt-3 pr-3 border-r last:border-r-0 border-ink/20 [&:nth-child(2)]:border-r-0 sm:[&:nth-child(2)]:border-r ${
                  i === 0 ? "" : i === 2 ? "sm:pl-3" : "pl-3"
                }`}
              >
                <dt className="font-display font-extrabold text-[30px] sm:text-[34px] leading-none">{k}</dt>
                <dd className="t-label text-ink-faint mt-1.5">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="col-span-12 lg:col-span-5 flex justify-center">
          <HeroArt />
        </div>
      </div>
    </section>
    </div>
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
