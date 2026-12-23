"use client";

import { decodeEmote, type TableState } from "@teexas/sdk";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { buzz, sfx } from "@/lib/sounds";

type Pos = { left: string; top: string };
interface Flight {
  id: number;
  from: number;
  to: number;
  item: string;
  /** Random numbers fixed at launch, so particles don't jump between renders. */
  bits: number[];
}

/** How each item flies: spin (degrees), arc height (% of the table) and flight time (s). */
const FLY: Record<string, { spin: number; arc: number; time: number }> = {
  "🍅": { spin: 720, arc: 14, time: 0.7 },
  "🍺": { spin: 120, arc: 10, time: 0.75 },
  "🌹": { spin: 240, arc: 18, time: 0.9 },
  "💣": { spin: 420, arc: 20, time: 0.85 },
  "👑": { spin: 0, arc: 24, time: 0.95 },
};
const STAY_MS = 2600;

/**
 * Items thrown between seats. Each flies in an arc from the thrower to the
 * target and lands with its own effect and sound: a tomato splats and drips,
 * a beer clinks and foams, a rose sheds petals, a bomb explodes and shakes
 * the table, and a crown settles on the target's head.
 */
export function Throws({
  table,
  pos,
  compact,
  mySeat,
  sceneRef,
}: {
  table: TableState;
  pos: (index: number, scale?: number) => Pos;
  compact: boolean;
  mySeat: number | null;
  sceneRef: RefObject<HTMLDivElement | null>;
}) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const seen = useRef<number[] | null>(null);
  useEffect(() => {
    const counts = table.seats.map((s) => s.emoteCount);
    const before = seen.current;
    seen.current = counts;
    if (!before) return;
    const fresh: Flight[] = [];
    table.seats.forEach((s, i) => {
      if (s.emoteCount === before[i]) return;
      const e = decodeEmote(s.emote);
      if (e?.kind === "throw" && table.seats[e.target]?.status !== "empty") {
        fresh.push({ id: Date.now() + i, from: i, to: e.target, item: e.text, bits: Array.from({ length: 40 }, Math.random) });
      }
    });
    if (!fresh.length) return;
    setFlights((f) => [...f, ...fresh]);
    for (const f of fresh) {
      const time = (FLY[f.item] ?? FLY["🍅"]).time;
      sfx.launch(f.item);
      setTimeout(() => {
        sfx.land(f.item);
        if (f.to === mySeat) buzz(f.item === "💣" ? [90, 40, 160] : f.item === "🍅" ? 70 : 30);
        if (f.item === "💣") shake(sceneRef.current);
      }, time * 1000);
      setTimeout(() => setFlights((all) => all.filter((x) => x.id !== f.id)), time * 1000 + STAY_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table.seq]);

  const size = compact ? 30 : 40;
  return (
    <>
      {flights.map((f) => {
        const fly = FLY[f.item] ?? FLY["🍅"];
        const a = pos(f.from);
        const b = pos(f.to);
        const [ax, ay, bx, by] = [a.left, a.top, b.left, b.top].map(parseFloat);
        const peak = Math.min(ay, by) - fly.arc;
        const landing = { delay: fly.time, size, bits: f.bits };
        return (
          <div key={f.id} className="pointer-events-none">
            <motion.div
              className="absolute z-40 -translate-x-1/2 -translate-y-1/2"
              style={{ fontSize: size, lineHeight: 1 }}
              initial={{ left: a.left, top: a.top, rotate: 0, scale: 0.6, opacity: 1 }}
              animate={{
                left: [a.left, `${(ax + bx) / 2}%`, b.left],
                top: [a.top, `${peak}%`, b.top],
                rotate: fly.spin,
                scale: [0.6, 1.35, 1],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: fly.time, ease: "easeInOut", opacity: { duration: fly.time + 0.05, times: [0, 0.92, 1] } }}
            >
              {f.item}
              {f.item === "💣" && <Fuse />}
            </motion.div>
            <div className="absolute z-40" style={{ left: b.left, top: b.top }}>
              {f.item === "🍅" && <Splat {...landing} />}
              {f.item === "🍺" && <Foam {...landing} />}
              {f.item === "🌹" && <Petals {...landing} />}
              {f.item === "💣" && <Boom {...landing} />}
              {f.item === "👑" && <Crown {...landing} />}
            </div>
          </div>
        );
      })}
    </>
  );
}

/** A short shake of the whole table (skipped for people who prefer less motion). */
function shake(el: HTMLElement | null) {
  if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [
      { transform: "translate(0, 0)" },
      { transform: "translate(-7px, 4px)" },
      { transform: "translate(6px, -5px)" },
      { transform: "translate(-4px, 3px)" },
      { transform: "translate(2px, -1px)" },
      { transform: "translate(0, 0)" },
    ],
    { duration: 450, easing: "ease-out" },
  );
}

interface Landing {
  delay: number;
  size: number;
  bits: number[];
}
const stay = STAY_MS / 1000;

/** Particles fly out from the impact point. */
const spread = (bits: number[], i: number, min: number, max: number) => {
  const angle = bits[i] * Math.PI * 2;
  const dist = min + bits[i + 20] * (max - min);
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
};

function Fuse() {
  return (
    <motion.span
      className="absolute -top-1 right-0 w-2 h-2 rounded-full bg-[#ffd54a] shadow-[0_0_8px_3px_#ff9d2e]"
      animate={{ scale: [1, 1.8, 0.8, 1.6, 1], opacity: [1, 0.6, 1, 0.7, 1] }}
      transition={{ duration: 0.25, repeat: Infinity }}
    />
  );
}

/** Tomato: a red splat with droplets, then the stain slides down and fades. */
function Splat({ delay, size, bits }: Landing) {
  return (
    <motion.div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0], y: [0, 0, 6, 18] }}
      transition={{ delay, duration: stay, times: [0, 0.05, 0.7, 1] }}
    >
      <motion.svg
        viewBox="0 0 100 100"
        width={size * 2.2}
        height={size * 2.2}
        className="block"
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.25, 1] }}
        transition={{ delay, duration: 0.3 }}
      >
        <path
          d="M50 14c8 0 9 12 17 10s14-6 15 3-9 11-6 18 14 9 9 18-14 2-18 9 2 16-8 16-6-12-14-12-16 9-20 1 6-12 1-18-16-6-14-15 13-4 14-12-8-14 1-17 13 7 23-1z"
          fill="#c4321f"
        />
        <ellipse cx="42" cy="40" rx="9" ry="6" fill="#e8634a" opacity=".7" />
        <path d="M46 30c2-5 8-6 10-2-3 0-6 1-10 2z" fill="#3f7d3a" />
      </motion.svg>
      {Array.from({ length: 9 }).map((_, i) => {
        const p = spread(bits, i, size * 0.9, size * 1.9);
        const r = 4 + bits[i + 10] * 6;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 rounded-full bg-[#c4321f]"
            style={{ width: r, height: r, marginLeft: -r / 2, marginTop: -r / 2 }}
            initial={{ x: 0, y: 0, scale: 0 }}
            animate={{ x: p.x, y: p.y + 10, scale: [0, 1, 0.8] }}
            transition={{ delay, duration: 0.45, ease: "easeOut" }}
          />
        );
      })}
    </motion.div>
  );
}

/** Beer: the mug lands with a clink, tips, and foam bubbles rise. */
function Foam({ delay, size, bits }: Landing) {
  return (
    <>
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ fontSize: size * 1.4, lineHeight: 1 }}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0, 1.3, 1.1, 1], rotate: [0, -28, -18, -24] }}
        transition={{ delay, duration: stay, times: [0, 0.08, 0.6, 1] }}
      >
        🍺
      </motion.div>
      <motion.div
        className="absolute -translate-x-1/2 t-label !text-[12px] text-brass-light whitespace-nowrap"
        style={{ top: -size * 1.4 }}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -6] }}
        transition={{ delay: delay + 0.15, duration: stay - 0.3, times: [0, 0.1, 0.8, 1] }}
      >
        Cheers!
      </motion.div>
      {Array.from({ length: 12 }).map((_, i) => {
        const r = 5 + bits[i] * 9;
        const x = (bits[i + 12] - 0.5) * size * 1.6;
        return (
          <motion.span
            key={i}
            className="absolute rounded-full border border-white/70 bg-[#fff8e1]/80"
            style={{ width: r, height: r, left: x - r / 2, top: -r / 2 }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -(size * 0.8 + bits[i + 24] * size * 1.4), x: (bits[i + 6] - 0.5) * 16, opacity: [0, 1, 0] }}
            transition={{ delay: delay + 0.1 + bits[i + 3] * 0.5, duration: 1.2, ease: "easeOut" }}
          />
        );
      })}
    </>
  );
}

/** Rose: it lands gently and petals drift down around the seat. */
function Petals({ delay, size, bits }: Landing) {
  return (
    <>
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ fontSize: size * 1.3, lineHeight: 1 }}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0, 1.2, 1, 1], rotate: [0, 12, -8, 0] }}
        transition={{ delay, duration: stay, times: [0, 0.1, 0.7, 1] }}
      >
        🌹
      </motion.div>
      {Array.from({ length: 10 }).map((_, i) => {
        const x = (bits[i] - 0.5) * size * 3;
        const w = 7 + bits[i + 10] * 6;
        return (
          <motion.span
            key={i}
            className="absolute rounded-[60%_40%_60%_40%]"
            style={{ width: w, height: w * 0.7, left: x, top: -size * 1.2, background: i % 3 ? "#d6334a" : "#f07a8a" }}
            initial={{ y: 0, opacity: 0, rotate: bits[i + 20] * 180 }}
            animate={{
              y: size * (1.6 + bits[i + 5] * 1.2),
              x: [0, 10, -8, 6],
              rotate: bits[i + 20] * 180 + 220,
              opacity: [0, 1, 1, 0],
            }}
            transition={{ delay: delay + bits[i + 15] * 0.6, duration: 1.8, ease: "easeIn" }}
          />
        );
      })}
    </>
  );
}

/** Bomb: a flash, a blast and smoke; the table shakes. */
function Boom({ delay, size, bits }: Landing) {
  return (
    <>
      <motion.span
        className="absolute rounded-full"
        style={{
          width: size * 3,
          height: size * 3,
          left: -size * 1.5,
          top: -size * 1.5,
          background: "radial-gradient(circle, #fff3c4 0%, #ffb340 35%, #e2461f 60%, transparent 72%)",
        }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.6, 2.2], opacity: [0, 1, 0] }}
        transition={{ delay, duration: 0.6, ease: "easeOut" }}
      />
      {Array.from({ length: 8 }).map((_, i) => {
        const p = spread(bits, i, size * 0.8, size * 1.8);
        const r = size * (0.5 + bits[i + 10] * 0.5);
        return (
          <motion.span
            key={i}
            className="absolute rounded-full bg-[#6b6259]/70 blur-[1px]"
            style={{ width: r, height: r, left: -r / 2, top: -r / 2 }}
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
            animate={{ x: p.x, y: p.y - size * 0.4, scale: 1.4, opacity: [0, 0.8, 0] }}
            transition={{ delay: delay + 0.1, duration: 1.6, ease: "easeOut" }}
          />
        );
      })}
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ fontSize: size * 1.9, lineHeight: 1 }}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0, 1.8, 1.4, 1.5] }}
        transition={{ delay, duration: 1.4, times: [0, 0.15, 0.7, 1] }}
      >
        💥
      </motion.div>
    </>
  );
}

/** Crown: it settles above the target's name, glowing, with sparkles. */
function Crown({ delay, size, bits }: Landing) {
  const lift = size * 1.5;
  return (
    <>
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_10px_#f4c84a]"
        style={{ fontSize: size * 1.3, lineHeight: 1, top: -lift }}
        initial={{ opacity: 0, y: -20, scale: 0.6 }}
        animate={{ opacity: [0, 1, 1, 0], y: [-20, 0, -4, 0], scale: [0.6, 1.15, 1, 1] }}
        transition={{ delay, duration: stay, times: [0, 0.15, 0.6, 1] }}
      >
        👑
      </motion.div>
      {Array.from({ length: 9 }).map((_, i) => {
        const p = spread(bits, i, size * 0.6, size * 1.4);
        return (
          <motion.span
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[#f4c84a]"
            style={{ left: p.x, top: p.y - lift * 0.6, fontSize: 10 + bits[i + 10] * 10 }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.3, 0], opacity: [0, 1, 0], rotate: 90 }}
            transition={{ delay: delay + 0.1 + bits[i + 5] * 1.2, duration: 0.8 }}
          >
            ✦
          </motion.span>
        );
      })}
    </>
  );
}
