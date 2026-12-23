"use client";

import { motion } from "motion/react";
import { useMemo } from "react";

/**
 * Chip denominations, largest first, in the house palette: note green, brass,
 * ink, navy, seal red, paper and mint. Edge spots are the classic inlay.
 */
export const DENOMINATIONS = [
  { value: 5000, body: "#24503f", edge: "#e0bf74" },
  { value: 1000, body: "#b48a3c", edge: "#17140f" },
  { value: 500, body: "#17140f", edge: "#a73827" },
  { value: 100, body: "#1b2a44", edge: "#e0bf74" },
  { value: 25, body: "#a73827", edge: "#eee6d3" },
  { value: 5, body: "#eee6d3", edge: "#17140f" },
  { value: 1, body: "#a9cdbb", edge: "#24503f" },
] as const;

type Denomination = (typeof DENOMINATIONS)[number];

/** Change `amount` the way a dealer would: fewest chips, largest first. */
export function breakdown(amount: number) {
  const out: { denom: Denomination; count: number }[] = [];
  let left = Math.max(0, Math.floor(amount));
  for (const denom of DENOMINATIONS) {
    const count = Math.floor(left / denom.value);
    if (count > 0) out.push({ denom, count });
    left -= count * denom.value;
  }
  return out;
}

/** Darken a hex colour for the chip's side band. */
const shade = (hex: string, f = 0.72) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(((n >> s) & 255) * f);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};

/** One chip seen from the rail: a top face and a striped edge (viewBox 40×26). */
function ChipSide({ denom, width }: { denom: Denomination; width: number }) {
  return (
    <svg viewBox="0 0 40 26" width={width} height={(width * 26) / 40} aria-hidden className="block overflow-visible">
      {/* Edge band with inlay stripes */}
      <path d="M1 9.5v6a19 8.8 0 0 0 38 0v-6a19 8.8 0 0 1-38 0z" fill={shade(denom.body)} stroke="#0b0a08" strokeWidth="0.8" />
      <path d="M1.6 12.6a18.4 8.4 0 0 0 36.8 0" fill="none" stroke={denom.edge} strokeWidth="5" strokeDasharray="3.6 4.4" />
      {/* Top face */}
      <ellipse cx="20" cy="9.5" rx="19" ry="8.8" fill={denom.body} stroke="#0b0a08" strokeWidth="0.8" />
      <ellipse cx="20" cy="9.5" rx="16.2" ry="7.4" fill="none" stroke={denom.edge} strokeWidth="2.8" strokeDasharray="4.2 3.2" />
      <ellipse cx="20" cy="9.5" rx="10.2" ry="4.6" fill={denom.body} stroke={denom.edge} strokeWidth="0.7" />
      <ellipse cx="20" cy="9.5" rx="7.8" ry="3.4" fill="none" stroke={denom.edge} strokeWidth="0.4" strokeDasharray="0.9 1" opacity="0.85" />
      {/* Sheen */}
      <ellipse cx="15" cy="6.4" rx="8" ry="2.4" fill="#fff" opacity="0.12" />
    </svg>
  );
}

/**
 * A pile of chip stacks for `amount`: one column per denomination (largest
 * first, up to `columns`), each column as tall as its chip count (capped).
 */
export function ChipPile({
  amount,
  chip = 22,
  columns = 3,
  maxHeight = 10,
  className = "",
}: {
  amount: number;
  /** Width of one chip in px. */
  chip?: number;
  columns?: number;
  maxHeight?: number;
  className?: string;
}) {
  const stacks = useMemo(() => breakdown(amount).slice(0, columns), [amount, columns]);
  const face = (chip * 26) / 40;
  const step = (chip * 6) / 40;
  return (
    <div className={`flex items-end ${className}`} aria-hidden>
      {stacks.map(({ denom, count }, col) => {
        const n = Math.min(count, maxHeight);
        return (
          <div
            key={denom.value}
            className="relative shrink-0"
            // Neighbouring stacks overlap a little and sit at slightly different depths.
            style={{
              width: chip,
              height: face + (n - 1) * step,
              marginLeft: col ? -chip * 0.2 : 0,
              marginBottom: col % 2 ? chip * 0.12 : 0,
              zIndex: col % 2 ? 0 : 1,
              filter: "drop-shadow(0 3px 2px rgb(var(--shade)/.5))",
            }}
          >
            {Array.from({ length: n }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute left-0"
                style={{ bottom: i * step }}
                initial={{ y: -8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.18, delay: Math.min(i, 8) * 0.025 }}
              >
                <ChipSide denom={denom} width={chip} />
              </motion.div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
