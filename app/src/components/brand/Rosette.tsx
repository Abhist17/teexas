import { useMemo } from "react";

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

/**
 * Guilloché rosette — the interlaced line work printed on banknotes to make
 * them impossible to forge. Each line is a polar wave
 *   r(θ) = R + A·sin(nθ + kφ) + B·sin(mθ − kφ/2)
 * and the moiré between neighbouring lines produces the lace.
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
  const paths = useMemo(() => {
    const rnd = prng(seed + variant);
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
    const steps = 720;
    const out: string[] = [];
    const draw = (count: number, R: number, A: number, B: number, n: number, m: number, phase: number) => {
      for (let k = 0; k < count; k++) {
        let d = "";
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * Math.PI * 2;
          const r = R + A * Math.sin(n * t + k * phase) + B * Math.sin(m * t - (k * phase) / 2);
          const x = r * Math.cos(t);
          const y = r * Math.sin(t);
          d += `${i ? "L" : "M"}${x.toFixed(4)} ${y.toFixed(4)}`;
        }
        out.push(d + "Z");
      }
    };
    // Spreading the lines over exactly one wave period makes them weave into lace.
    const weave = (_n: number, count: number) => (Math.PI * 2) / count;
    if (variant === "ring") {
      const n = pick([36, 42, 48]);
      const count = lines ?? 12;
      draw(count, 0.84, 0.07, 0.02, n, n / 2, weave(n, count));
    } else if (variant === "medallion") {
      const n = pick([9, 11, 12, 13]);
      const count = lines ?? 14;
      draw(count, 0.52, 0.2, 0.05, n, Math.round(n / 3), weave(n, count));
      draw(Math.ceil(count * 0.7), 0.88, 0.05, 0.015, n * 4, n * 2, weave(n * 4, Math.ceil(count * 0.7)));
    } else {
      const n = pick([16, 18, 20, 24]);
      const count = lines ?? 24;
      draw(Math.round(count * 0.75), 0.88, 0.055, 0.018, n * 3, n, weave(n * 3, Math.round(count * 0.75)));
      draw(count, 0.6, 0.11 + rnd() * 0.03, 0.035, n, Math.round(n / 4), weave(n, count));
      draw(Math.round(count * 0.6), 0.3, 0.09, 0.03, Math.round(n / 2), Math.round(n / 6) || 2, weave(Math.round(n / 2), Math.round(count * 0.6)));
    }
    return out;
  }, [seed, variant, lines]);

  return (
    <svg
      viewBox="-1.02 -1.02 2.04 2.04"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <g fill="none" stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} vectorEffect="non-scaling-stroke">
        {paths.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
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
  const paths = useMemo(() => {
    const out: string[] = [];
    const W = 1000;
    for (let k = 0; k < lines; k++) {
      let d = "";
      for (let x = 0; x <= W; x += 4) {
        const t = (x / W) * Math.PI * 2 * waves;
        const y = height / 2 + Math.sin(t + (k * Math.PI) / lines) * (height * 0.32) + Math.sin(t * 0.5 - k) * (height * 0.08);
        d += `${x ? "L" : "M"}${x} ${y.toFixed(2)}`;
      }
      out.push(d);
    }
    return out;
  }, [lines, waves, height]);
  return (
    <svg viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" className={className} aria-hidden>
      <g fill="none" stroke={stroke} strokeWidth={0.7} vectorEffect="non-scaling-stroke">
        {paths.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
