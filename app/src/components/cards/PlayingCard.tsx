"use client";

import { motion } from "motion/react";
import { LogoMark } from "../brand/Logo";
import { Rosette } from "../brand/Rosette";

export const SUIT_PATHS: Record<"s" | "h" | "d" | "c", string> = {
  h: "M50 90C22 66 6 50 6 31 6 17 17 7 30 7c9 0 16 5 20 12 4-7 11-12 20-12 13 0 24 10 24 24 0 19-16 35-44 59Z",
  d: "M50 4 86 50 50 96 14 50Z",
  s: "M50 5c30 25 44 40 44 57 0 13-10 22-22 22-8 0-15-4-18-10 1 9 5 16 13 22H33c8-6 12-13 13-22-3 6-10 10-18 10C16 84 6 75 6 62 6 45 20 30 50 5Z",
  c: "M50 8a19 19 0 0 1 16 29 19 19 0 1 1-12 31c1 11 5 19 13 26H33c8-7 12-15 13-26a19 19 0 1 1-12-31A19 19 0 0 1 50 8Z",
};

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = ["c", "d", "h", "s"] as const;

export function SuitIcon({ suit, className, color }: { suit: "s" | "h" | "d" | "c"; className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={SUIT_PATHS[suit]} fill={color ?? "currentColor"} />
    </svg>
  );
}

const SIZES = {
  xs: "w-8 h-11 text-[11px]",
  sm: "w-11 h-[62px] text-[15px]",
  /** Board cards on a phone. */
  ms: "w-10 h-14 text-[14px]",
  md: "w-[62px] h-[87px] text-[20px]",
  lg: "w-[86px] h-[120px] text-[28px]",
  xl: "w-[118px] h-[165px] text-[38px]",
  /** Landing hero: sized from the art box (a size container), so it scales with it. */
  hero: "w-[37cqw] h-[51.8cqw] text-[9cqw]",
};
export type CardSize = keyof typeof SIZES;

/**
 * A playing card. `card` is 0..51 (rank = c % 13, suit = c / 13) or 255 / null
 * for a face-down card. Face-down cards show a rosette seeded by `backSeed`.
 */
export function PlayingCard({
  card,
  size = "md",
  backSeed = "teexas",
  dim = false,
  highlight = false,
  className = "",
  delay = 0,
}: {
  card: number | null;
  size?: CardSize;
  backSeed?: string;
  dim?: boolean;
  highlight?: boolean;
  className?: string;
  delay?: number;
}) {
  const faceUp = card !== null && card !== 255;
  return (
    <motion.div
      role="img"
      aria-label={faceUp ? cardName(card!) : "Face-down card"}
      className={`relative ${SIZES[size]} shrink-0 select-none ${className}`}
      style={{ perspective: 800 }}
      initial={{ y: -18, opacity: 0, rotate: -4 }}
      animate={{ y: 0, opacity: dim ? 0.38 : 1, rotate: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d" }}
        initial={false}
        animate={{ rotateY: faceUp ? 0 : 180 }}
        transition={{ duration: 0.55, delay: faceUp ? delay : 0, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="absolute inset-0" style={{ backfaceVisibility: "hidden" }}>
          {faceUp && <CardFace card={card!} highlight={highlight} />}
        </div>
        <div className="absolute inset-0" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
          <CardBack seed={backSeed} />
        </div>
      </motion.div>
    </motion.div>
  );
}

export function CardFace({ card, highlight }: { card: number; highlight: boolean }) {
  const r = card % 13;
  const s = SUITS[Math.floor(card / 13)];
  const red = s === "h" || s === "d";
  const color = red ? "var(--color-seal)" : "var(--color-ink)";
  const face = r >= 9 && r <= 11;
  return (
    <div
      className={`absolute inset-0 rounded-[7%/5%] border border-ink/80 bg-[#f8f2e4] overflow-hidden ${
        highlight ? "ring-2 ring-brass-light ring-offset-2 ring-offset-transparent" : ""
      }`}
      style={{ boxShadow: "0 1px 0 rgba(0,0,0,.25), 0 8px 18px -8px rgba(0,0,0,.55)" }}
    >
      <div className="absolute inset-[5%] rounded-[5%/3.5%] border border-ink/15" />
      <div className="absolute left-[9%] top-[5%] flex flex-col items-center leading-none" style={{ color }}>
        <span className="font-display font-extrabold tracking-tight" style={{ fontSize: "1em" }}>
          {RANKS[r]}
        </span>
        <SuitIcon suit={s} className="w-[0.62em] h-[0.62em] mt-[0.08em]" color={color} />
      </div>
      <div className="absolute right-[9%] bottom-[5%] flex flex-col items-center leading-none rotate-180" style={{ color }}>
        <span className="font-display font-extrabold tracking-tight" style={{ fontSize: "1em" }}>
          {RANKS[r]}
        </span>
        <SuitIcon suit={s} className="w-[0.62em] h-[0.62em] mt-[0.08em]" color={color} />
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        {face ? (
          <div className="relative w-[58%] aspect-square flex items-center justify-center" style={{ color }}>
            <Rosette seed={`face-${card}`} variant="medallion" lines={7} className="absolute inset-0 w-full h-full" opacity={0.55} />
            <span className="relative t-inline" style={{ fontSize: "1.55em" }}>
              {RANKS[r]}
            </span>
          </div>
        ) : r === 12 ? (
          <div className="relative w-[60%] aspect-square flex items-center justify-center">
            <Rosette seed={`ace-${s}`} variant="ring" lines={8} className="absolute inset-0 w-full h-full" stroke={color} opacity={0.5} />
            <SuitIcon suit={s} className="w-[48%] h-[48%]" color={color} />
          </div>
        ) : (
          <SuitIcon suit={s} className="w-[38%] h-[38%] opacity-95" color={color} />
        )}
      </div>
    </div>
  );
}

export function CardBack({ seed }: { seed: string }) {
  return (
    <div
      className="absolute inset-0 rounded-[7%/5%] overflow-hidden border border-[#0a1f18]"
      style={{
        background: "linear-gradient(160deg, #1d4b3b, #0d2e23)",
        boxShadow: "0 1px 0 rgba(0,0,0,.3), 0 8px 18px -8px rgba(0,0,0,.6)",
      }}
    >
      <div className="absolute inset-[6%] rounded-[5%/3.5%] border border-brass-light/60" />
      <div className="absolute inset-[10%] flex items-center justify-center text-brass-light">
        <Rosette seed={seed} variant="lace" lines={12} className="w-[135%] h-[135%] absolute" opacity={0.75} />
        <div className="relative w-[34%] aspect-square rounded-full bg-[#0d2e23] border border-brass-light/70 flex items-center justify-center">
          <LogoMark className="w-[58%] h-[58%]" color="var(--color-brass-light)" title="Teexas" />
        </div>
      </div>
    </div>
  );
}

const RANK_WORDS = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];
const SUIT_WORDS = ["clubs", "diamonds", "hearts", "spades"];
export const cardName = (c: number) => `${RANK_WORDS[c % 13]} of ${SUIT_WORDS[Math.floor(c / 13)]}`;

export const cardLabel = (c: number) => `${RANKS[c % 13]}${"♣♦♥♠"[Math.floor(c / 13)]}`;
