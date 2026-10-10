"use client";

import { currentFreeroll } from "@teexas/sdk";
import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "@/lib/config";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { FilmButton } from "./Film";
import { PlayingCard } from "../cards/PlayingCard";
import { Rosette } from "../brand/Rosette";
import { Seal } from "../brand/Seal";
import { Stop } from "../brand/Stop";

const ACE_SPADES = 3 * 13 + 12;
const KING_SPADES = 3 * 13 + 11;

/** People at tables right now (null while loading). */
export type Live = { players: number; tables: number } | null;

export function Hero({ live = null }: { live?: Live }) {
  const [mine, setMine] = useState(false);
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

      <div className="mt-8 grid grid-cols-12 gap-y-14 lg:gap-x-8 items-center">
        <div className="col-span-12 lg:col-span-7">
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
          <p className="mt-8 max-w-[36ch] text-[21px] leading-[1.35] text-ink-soft">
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
            <FilmButton className="group flex items-center gap-3 t-label !text-[12px] text-ink hover:text-seal transition-colors self-start sm:self-auto">
              <span className="w-10 h-10 rounded-full border-2 border-ink flex items-center justify-center text-[13px] pl-0.5 group-hover:bg-seal group-hover:text-paper group-hover:border-seal transition-colors">
                ▶
              </span>
              Watch the film · 90 s
            </FilmButton>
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
              <div key={v} className="pt-3 pr-3 border-r last:border-r-0 border-ink/20">
                <dt className="font-display font-extrabold text-[34px] leading-none">{k}</dt>
                <dd className="t-label text-ink-faint mt-1.5">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="col-span-12 lg:col-span-5 flex justify-center">
          <figure className="relative w-[min(88vw,520px)] aspect-square">
            <Rosette seed="hero" variant="lace" className="absolute inset-0 w-full h-full text-note spin-slow" opacity={0.85} />
            <Rosette seed="hero-ring" variant="ring" className="absolute inset-[-4%] w-[108%] h-[108%] text-seal/50 spin-slower" />
            <div
              className="absolute inset-0 flex items-center justify-center"
              onMouseEnter={() => setMine(true)}
              onMouseLeave={() => setMine(false)}
              onClick={() => setMine((m) => !m)}
            >
              <div className="relative flex cursor-pointer scale-[0.78] sm:scale-100" style={{ perspective: 900 }}>
                <div style={{ transform: "rotate(-9deg) translateX(18px)" }}>
                  <PlayingCard card={mine ? ACE_SPADES : null} size="xl" backSeed="hero-a" />
                </div>
                <div style={{ transform: "rotate(7deg) translateX(-18px) translateY(10px)" }}>
                  <PlayingCard card={mine ? KING_SPADES : null} size="xl" backSeed="hero-b" delay={0.06} />
                </div>
                <motion.div
                  className="absolute -right-8 sm:-right-16 -bottom-14 w-[130px] h-[130px] sm:w-[150px] sm:h-[150px] pointer-events-none"
                  animate={{ opacity: mine ? 0 : 1, scale: mine ? 1.15 : 1 }}
                  transition={{ duration: 0.25 }}
                >
                  <Seal word="SEALED" className="w-full h-full" />
                </motion.div>
              </div>
            </div>
          </figure>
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
