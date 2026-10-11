"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PlayingCard, SUIT_PATHS } from "../cards/PlayingCard";
import { Rosette } from "../brand/Rosette";
import { LockSeal } from "../brand/Seal";

const ACE_SPADES = 3 * 13 + 12;
const KING_SPADES = 3 * 13 + 11;

/**
 * Chips around the cards. Position and size are in % of the art box; tilt in
 * degrees; `depth` is how far the chip drifts with the mouse (near ones more);
 * `spin` is seconds per turn (negative turns the other way); `blur` puts the
 * nearest ones out of focus.
 */
type ChipSpot = {
  x: number;
  y: number;
  size: number;
  rx: number;
  ry: number;
  rz: number;
  depth: number;
  spin: number;
  float: number;
  delay: number;
  blur?: number;
};
const BACK_CHIPS: ChipSpot[] = [{ x: 3, y: 1, size: 22, rx: 56, ry: -16, rz: 18, depth: 10, spin: 52, float: 7, delay: 0 }];
const FRONT_CHIPS: ChipSpot[] = [
  { x: -5, y: 49, size: 21, rx: 60, ry: 24, rz: -30, depth: 18, spin: -60, float: 8.5, delay: -2, blur: 1.4 },
  { x: 43, y: 71, size: 27, rx: 52, ry: -10, rz: 4, depth: 12, spin: 68, float: 9.5, delay: -4 },
];
const NEAR_CHIPS: ChipSpot[] = [
  { x: 86, y: -6, size: 24, rx: 48, ry: 28, rz: 40, depth: 36, spin: -44, float: 10, delay: -1, blur: 7 },
  { x: 90, y: 68, size: 29, rx: 58, ry: -24, rz: 12, depth: 44, spin: 46, float: 11, delay: -6, blur: 8 },
];

/** Rim inlays as ring sectors: angle a (radians) ± w, between radii r0 and r1, in a 100×100 box. */
function sector(a: number, w: number, r0: number, r1: number) {
  const p = (r: number, t: number) => `${(50 + r * Math.sin(t)).toFixed(2)} ${(50 - r * Math.cos(t)).toFixed(2)}`;
  return `M${p(r1, a - w)}A${r1} ${r1} 0 0 1 ${p(r1, a + w)}L${p(r0, a + w)}A${r0} ${r0} 0 0 0 ${p(r0, a - w)}Z`;
}
const INLAYS = Array.from({ length: 8 }, (_, i) => sector((i * Math.PI) / 4, 0.17, 37, 49.6));

const BODY = "#a73827";
const CREAM = "#eee6d3";

/** One slice of a chip: the face on top, darker rim slices under it make the edge. */
function ChipLayer({ face, z }: { face: boolean; z: string }) {
  const body = face ? BODY : "#7c2518";
  const cream = face ? CREAM : "#c7b99b";
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" style={{ transform: `translateZ(${z})` }} aria-hidden>
      <circle cx="50" cy="50" r="49.6" fill={body} />
      {INLAYS.map((d) => (
        <path key={d} d={d} fill={cream} />
      ))}
      {face ? (
        <>
          <circle cx="50" cy="50" r="49.3" fill="none" stroke="#3d120b" strokeWidth="0.8" />
          <circle cx="50" cy="50" r="34" fill="none" stroke={cream} strokeWidth="1.1" strokeDasharray="1.3 1.5" />
          <circle cx="50" cy="50" r="29" fill={cream} />
          <circle cx="50" cy="50" r="26.5" fill="none" stroke={body} strokeWidth="0.6" />
          <circle cx="50" cy="50" r="24.4" fill="none" stroke={body} strokeWidth="0.3" strokeDasharray="0.7 0.9" />
          <path d={SUIT_PATHS.s} transform="translate(37.4 37) scale(0.252)" fill={body} />
          <ellipse cx="38" cy="30" rx="30" ry="17" fill="#fff" opacity="0.07" />
        </>
      ) : null}
    </svg>
  );
}

/** A poker chip with real thickness (stacked slices in 3D), floating and turning slowly. */
function Chip3D({ c }: { c: ChipSpot }) {
  const slices = 10;
  // Thickness is about 9% of the diameter, like a real 39 mm chip.
  const step = (c.size * 0.09) / (slices - 1);
  return (
    <div
      className="hero-chip absolute pointer-events-none"
      style={
        {
          left: `${c.x}%`,
          top: `${c.y}%`,
          width: `${c.size}cqw`,
          height: `${c.size}cqw`,
          filter: c.blur ? `blur(${c.blur}px)` : undefined,
          "--depth": c.depth,
        } as CSSProperties
      }
    >
      <div className="chip-float w-full h-full" style={{ animationDuration: `${c.float}s`, animationDelay: `${c.delay}s` }}>
        <div
          className="chip-spin relative w-full h-full"
          style={
            {
              "--rx": `${c.rx}deg`,
              "--ry": `${c.ry}deg`,
              "--rz": `${c.rz}deg`,
              animationDuration: `${Math.abs(c.spin)}s`,
              animationDirection: c.spin < 0 ? "reverse" : "normal",
            } as CSSProperties
          }
        >
          {Array.from({ length: slices }, (_, i) => (
            <ChipLayer key={i} face={i === 0} z={`${(-i * step).toFixed(3)}cqw`} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Ink spray under the rosette, fixed so server and browser draw the same dots. */
const SPECKS = (() => {
  let s = 20261011;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 140 }, () => {
    const a = (0.25 + r() * 0.9) * Math.PI;
    const d = 40 + Math.pow(r(), 0.7) * 13;
    return [(50 + Math.cos(a) * d).toFixed(2), (50 + Math.sin(a) * d).toFixed(2), (0.12 + r() * r() * 0.55).toFixed(2)];
  });
})();

/**
 * The hero picture: two sealed cards on an engraved rosette, chips in the air
 * and the padlock stamp. Hover (or tap) turns the cards up: they're yours.
 */
export function HeroArt() {
  const [mine, setMine] = useState(false);
  const box = useRef<HTMLElement>(null);
  // Hover reveals for a mouse; a tap toggles on touch (a tap also fires hover, which would cancel it out).
  const pointer = useRef("mouse");

  // Chips drift with the mouse, near ones more than far ones.
  useEffect(() => {
    const el = box.current;
    if (!el || !matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--px", ((e.clientX / innerWidth - 0.5) * 2).toFixed(3));
        el.style.setProperty("--py", ((e.clientY / innerHeight - 0.5) * 2).toFixed(3));
      });
    };
    addEventListener("pointermove", move);
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <figure ref={box} className="relative w-[min(88vw,610px)] aspect-square select-none" style={{ containerType: "inline-size" }}>
      <Rosette seed="hero" variant="lace" className="absolute inset-[-3%] w-[106%] h-[106%] text-seal spin-slow" opacity={0.42} />
      <Rosette seed="hero-ring" variant="ring" className="absolute inset-[-7%] w-[114%] h-[114%] text-seal/40 spin-slower" />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full text-seal" aria-hidden>
        {SPECKS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="currentColor" opacity="0.32" />
        ))}
      </svg>

      {BACK_CHIPS.map((c, i) => (
        <Chip3D key={i} c={c} />
      ))}

      <div
        className="absolute inset-[8%] cursor-pointer"
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setMine(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setMine(false)}
        onClick={() => pointer.current !== "mouse" && setMine((m) => !m)}
      />
      <div className="absolute pointer-events-none" style={{ left: "45%", top: "9%", transform: "rotate(12deg)", filter: "drop-shadow(0 2.4cqw 2.6cqw rgba(23,20,15,.32))" }}>
        <PlayingCard card={mine ? KING_SPADES : null} size="hero" backSeed="hero-b" delay={0.06} />
      </div>
      <div className="absolute pointer-events-none" style={{ left: "15%", top: "23%", transform: "rotate(-13deg)", filter: "drop-shadow(0 2.8cqw 3cqw rgba(23,20,15,.38))" }}>
        <PlayingCard card={mine ? ACE_SPADES : null} size="hero" backSeed="hero-a" />
      </div>

      {FRONT_CHIPS.map((c, i) => (
        <Chip3D key={i} c={c} />
      ))}

      <motion.div
        className="absolute pointer-events-none"
        style={{ right: "-1%", top: "47%", width: "36%", height: "36%", rotate: -14 }}
        animate={{ opacity: mine ? 0 : 1, scale: mine ? 1.15 : 1 }}
        transition={{ duration: 0.25 }}
      >
        <LockSeal className="w-full h-full" />
      </motion.div>

      {NEAR_CHIPS.map((c, i) => (
        <Chip3D key={i} c={c} />
      ))}
    </figure>
  );
}
