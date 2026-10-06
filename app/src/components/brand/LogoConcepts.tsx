"use client";

import { useId } from "react";
import { SUIT_PATHS } from "../cards/PlayingCard";

type Tone = "ink" | "paper";
const INK = "var(--color-ink)";
const PAPER = "var(--color-paper)";
const SEAL = "var(--color-seal)";
const BRASS = "var(--color-brass-light)";

/** A — the spade with a keyhole cut through it: poker + privacy. */
export function KeyholeSpade({ tone = "ink", className }: { tone?: Tone; className?: string }) {
  const id = useId().replace(/:/g, "");
  const body = tone === "ink" ? SEAL : SEAL;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Keyhole spade">
      <defs>
        <mask id={`kh-${id}`}>
          <rect width="100" height="100" fill="white" />
          <circle cx="50" cy="50" r="9.5" fill="black" />
          <path d="M45.5 54 h9 l3.2 17 h-15.4z" fill="black" />
        </mask>
      </defs>
      <path d={SUIT_PATHS.s} fill={body} mask={`url(#kh-${id})`} />
    </svg>
  );
}

/** B — a minted seal: rim text, double ring, spade at the centre. */
export function SealedCoin({ tone = "ink", className }: { tone?: Tone; className?: string }) {
  const id = useId().replace(/:/g, "");
  const fg = tone === "ink" ? INK : PAPER;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Sealed coin">
      <defs>
        <path id={`rim-${id}`} d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke={fg} strokeWidth="2.6" />
      <circle cx="50" cy="50" r="43" fill="none" stroke={fg} strokeWidth="0.8" />
      <circle cx="50" cy="50" r="29" fill="none" stroke={fg} strokeWidth="0.8" />
      <text fill={fg} fontFamily="var(--font-plex-mono)" fontSize="6.4" fontWeight="600" letterSpacing="1.15">
        <textPath href={`#rim-${id}`}>TEEXAS · HOLD&apos;EM · NOBODY SEES YOUR CARDS ·</textPath>
      </text>
      <g transform="translate(31 30) scale(0.38)">
        <path d={SUIT_PATHS.s} fill={SEAL} />
      </g>
    </svg>
  );
}

/** C — an Art Deco TX monogram inside a diamond. */
export function DecoMonogram({ tone = "ink", className }: { tone?: Tone; className?: string }) {
  const fg = tone === "ink" ? INK : PAPER;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="TX monogram">
      <path d="M50 3 L97 50 L50 97 L3 50Z" fill="none" stroke={fg} strokeWidth="2.6" />
      <path d="M50 10 L90 50 L50 90 L10 50Z" fill="none" stroke={SEAL} strokeWidth="1" />
      <text
        x="50"
        y="63"
        textAnchor="middle"
        fill={fg}
        fontFamily="var(--font-shoulders-inline)"
        fontWeight="800"
        fontSize="38"
        letterSpacing="-1"
      >
        TX
      </text>
    </svg>
  );
}

/** D — the 1939 World's Fair trylon and perisphere, read as an "A" for ace. */
export function TrylonAce({ tone = "ink", className }: { tone?: Tone; className?: string }) {
  const fg = tone === "ink" ? INK : PAPER;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Trylon and perisphere ace">
      {/* Sunburst rays behind */}
      <g stroke={BRASS} strokeWidth="0.9" opacity="0.9">
        {Array.from({ length: 13 }).map((_, i) => {
          const a = Math.PI * (1.05 + (i / 12) * 0.9);
          // Rounded so server and browser render identical attributes.
          const p = (r: number, f: (x: number) => number, c: number) => +(c + f(a) * r).toFixed(2);
          return <line key={i} x1={p(30, Math.cos, 50)} y1={p(30, Math.sin, 70)} x2={p(46, Math.cos, 50)} y2={p(46, Math.sin, 70)} />;
        })}
      </g>
      {/* Perisphere */}
      <circle cx="50" cy="70" r="24" fill={fg} />
      {/* Trylon: the tall spire forms the A */}
      <path d="M50 4 L66 92 L58 92 L50 46 L42 92 L34 92Z" fill={SEAL} />
      <rect x="38" y="70" width="24" height="5" fill={tone === "ink" ? PAPER : INK} />
    </svg>
  );
}

export const CONCEPTS = [
  {
    key: "keyhole",
    name: "Keyhole Spade",
    Mark: KeyholeSpade,
    why: "Poker and privacy in one silhouette. The keyhole says “locked”, the spade says “cards”. Bold enough to read at 16 px and as an X avatar.",
  },
  {
    key: "coin",
    name: "Sealed Coin",
    Mark: SealedCoin,
    why: "A minted seal that matches the site’s stamps and banknote language. Feels like a certificate of fairness; strongest on merch and banners, rim text fades when tiny.",
  },
  {
    key: "monogram",
    name: "TX Deco Monogram",
    Mark: DecoMonogram,
    why: "Art Deco lettering in a diamond (the card suit). Elegant and typographic, the most “brand” of the four; says less about privacy.",
  },
  {
    key: "trylon",
    name: "Trylon Ace",
    Mark: TrylonAce,
    why: "The 1939 World’s Fair spire and sphere forming an A for ace. A direct nod to the Crypto World’s Fair theme; most distinctive, least literal.",
  },
] as const;
