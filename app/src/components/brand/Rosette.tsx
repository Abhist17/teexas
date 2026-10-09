"use client";

import { useEffect, useRef, useState } from "react";

/** Small deterministic PRNG so a seed always draws the same rosette. */
function prng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export type RosetteVariant = "lace" | "ring" | "medallion";

interface Props {
  seed?: string;
  variant?: RosetteVariant;
  lines?: number;
  className?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  title?: string;
}

/** Paths live in a ±1000 box as integers: compact strings, sub-pixel detail at any size we draw. */
const UNIT = 1000;
const cache = new Map<string, string[]>();

/** One closed polar wave as a relative path ("l dx dy" steps), about ten points per period of its fastest term. */
function polarWave(R: number, A: number, B: number, n: number, m: number, phase: number, k: number) {
  const steps = Math.min(720, Math.max(180, Math.max(n, m) * 10));
  let d = "";
  let px = 0;
  let py = 0;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = R + A * Math.sin(n * t + k * phase) + B * Math.sin(m * t - (k * phase) / 2);
    const x = Math.round(r * Math.cos(t) * UNIT);
    const y = Math.round(r * Math.sin(t) * UNIT);
    if (i === 0) d = `M${x} ${y}`;
    else {
      const dy = y - py;
      d += `l${x - px}${dy < 0 ? "" : " "}${dy}`;
    }
    px = x;
    py = y;
  }
  return d + "Z";
}

function rosettePaths(seed: string, variant: RosetteVariant, lines?: number) {
  const key = `${seed}|${variant}|${lines ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rnd = prng(seed + variant);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const out: string[] = [];
  const draw = (count: number, R: number, A: number, B: number, n: number, m: number, phase: number) => {
    for (let k = 0; k < count; k++) out.push(polarWave(R, A, B, n, m, phase, k));
  };
  // Spreading the lines over exactly one wave period makes them weave into lace.
  const weave = (count: number) => (Math.PI * 2) / count;
  if (variant === "ring") {
    const n = pick([36, 42, 48]);
    const count = lines ?? 12;
    draw(count, 0.84, 0.07, 0.02, n, n / 2, weave(count));
  } else if (variant === "medallion") {
    const n = pick([9, 11, 12, 13]);
    const count = lines ?? 14;
    draw(count, 0.52, 0.2, 0.05, n, Math.round(n / 3), weave(count));
    const outer = Math.ceil(count * 0.7);
    draw(outer, 0.88, 0.05, 0.015, n * 4, n * 2, weave(outer));
  } else {
    const n = pick([16, 18, 20, 24]);
    const count = lines ?? 24;
    const rim = Math.round(count * 0.75);
    draw(rim, 0.88, 0.055, 0.018, n * 3, n, weave(rim));
    draw(count, 0.6, 0.11 + rnd() * 0.03, 0.035, n, Math.round(n / 4), weave(count));
    const core = Math.round(count * 0.6);
    draw(core, 0.3, 0.09, 0.03, Math.round(n / 2), Math.round(n / 6) || 2, weave(core));
  }
  cache.set(key, out);
  return out;
}

/** Set once the page has been idle after its first paint. */
let pageIdle = false;
/** Draw every rosette at once (frame-by-frame rendering, e.g. the film). */
let drawNow = false;
export const drawRosettesNow = () => {
  drawNow = true;
  pageIdle = true;
};

/**
 * True once the browser is idle after the first paint and the element is near
 * the viewport, so decoration never delays content or draws off-screen.
 * Anything mounted later (a newly dealt card) draws at once.
 */
function useIdle(ref?: React.RefObject<Element | null>) {
  const [idle, setIdle] = useState(pageIdle);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref?.current;
    if (!el || typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: "400px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  useEffect(() => {
    if (idle) return;
    const done = () => {
      pageIdle = true;
      setIdle(true);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(done, { timeout: 400 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(done, 50);
    return () => clearTimeout(t);
  }, [idle]);
  return drawNow || (idle && near);
}

/**
 * Guilloché rosette — the interlaced line work printed on banknotes to make
 * them impossible to forge. Each line is a polar wave
 *   r(θ) = R + A·sin(nθ + kφ) + B·sin(mθ − kφ/2)
 * and the moiré between neighbouring lines produces the lace. Drawn in the
 * browser once the page is idle, so it never delays the content.
 */
export function Rosette({
  seed = "teexas",
  variant = "lace",
  lines,
  className,
  stroke = "currentColor",
  strokeWidth = 0.6,
  opacity = 1,
  title,
}: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const idle = useIdle(ref);
  const paths = idle ? rosettePaths(seed, variant, lines) : null;
  return (
    <svg
      ref={ref}
      viewBox="-1020 -1020 2040 2040"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <g
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        vectorEffect="non-scaling-stroke"
        style={{ opacity: paths ? opacity : 0, transition: "opacity 600ms ease" }}
      >
        {paths?.map((d, i) => <path key={i} d={d} vectorEffect="non-scaling-stroke" />)}
      </g>
    </svg>
  );
}

/** Horizontal engraved wave band, used as section dividers and ticket borders. */
export function GuillocheBand({
  className,
  lines = 9,
  waves = 18,
  stroke = "currentColor",
  height = 40,
}: {
  className?: string;
  lines?: number;
  waves?: number;
  stroke?: string;
  height?: number;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const idle = useIdle(ref);
  const paths = idle ? bandPaths(lines, waves, height) : null;
  return (
    <svg ref={ref} viewBox={`0 0 1000 ${height * 10}`} preserveAspectRatio="none" className={className} aria-hidden>
      <g
        fill="none"
        stroke={stroke}
        strokeWidth={0.7}
        vectorEffect="non-scaling-stroke"
        style={{ opacity: paths ? 1 : 0, transition: "opacity 600ms ease" }}
      >
        {paths?.map((d, i) => <path key={i} d={d} vectorEffect="non-scaling-stroke" />)}
      </g>
    </svg>
  );
}

function bandPaths(lines: number, waves: number, height: number) {
  const key = `band|${lines}|${waves}|${height}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out: string[] = [];
  const W = 1000;
  // About twelve points per wave.
  const step = Math.max(2, Math.floor(W / (waves * 12)));
  for (let k = 0; k < lines; k++) {
    let d = "";
    let py = 0;
    for (let x = 0; x <= W; x += step) {
      const t = (x / W) * Math.PI * 2 * waves;
      // Heights are stored ×10 as integers (the viewBox is scaled to match).
      const y = Math.round((height / 2 + Math.sin(t + (k * Math.PI) / lines) * (height * 0.32) + Math.sin(t * 0.5 - k) * (height * 0.08)) * 10);
      if (x === 0) d = `M0 ${y}`;
      else {
        const dy = y - py;
        d += `l${step}${dy < 0 ? "" : " "}${dy}`;
      }
      py = y;
    }
    out.push(d);
  }
  cache.set(key, out);
  return out;
}
