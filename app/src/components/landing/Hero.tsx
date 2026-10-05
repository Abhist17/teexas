"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useState } from "react";
import { PlayingCard } from "../cards/PlayingCard";
import { Rosette } from "../brand/Rosette";
import { Seal } from "../brand/Seal";

const ACE_SPADES = 3 * 13 + 12;
const KING_SPADES = 3 * 13 + 11;

export function Hero() {
  const [mine, setMine] = useState(false);
  return (
    <section className="relative mx-auto max-w-[1360px] px-4 sm:px-8 pt-6 sm:pt-10 pb-16 sm:pb-24">
      <div className="flex items-center gap-4 t-label text-ink-faint">
        <span>Exhibit Nº 9 — The card room of tomorrow</span>
        <span className="hidden sm:block flex-1 rule-dots" />
        <span className="t-serial !text-[11px]">Nº 0001939</span>
      </div>

      <div className="mt-8 grid grid-cols-12 gap-x-8 gap-y-14 items-center">
        <div className="col-span-12 lg:col-span-7">
          <motion.h1
            className="t-inline text-[clamp(64px,12.4vw,176px)]"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            Nobody
            <br />
            sees your
            <br />
            cards.
          </motion.h1>
          <motion.p
            className="t-stencil text-seal text-[clamp(26px,4.4vw,62px)] leading-none mt-4"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.35 }}
          >
            Not even the house.
          </motion.p>
          <p className="mt-8 max-w-[36ch] text-[21px] leading-[1.35] text-ink-soft">
            Teexas is No-Limit Hold&apos;em dealt inside a hardware-sealed vault on Solana. Your hole cards are encrypted
            to you alone. The deck is encrypted to <em>no one</em>. Every shuffle is provably random and every pot
            settles on-chain.
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Link href="/lobby" className="btn btn-ink">
              Take a seat <span aria-hidden>→</span>
            </Link>
            <Link href="/lobby?practice=1" className="btn btn-paper">
              Practice vs. Elektro
            </Link>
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
            <figcaption className="absolute -bottom-10 left-0 right-0 text-center t-label text-ink-faint">
              {mine ? "Fig. 1b — …and as seen by you." : "Fig. 1a — Your hand, as seen by everyone else. Hover to look."}
            </figcaption>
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
