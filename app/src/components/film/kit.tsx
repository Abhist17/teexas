"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "../brand/Logo";
import { Rosette } from "../brand/Rosette";
import { Chip } from "../cards/Chip";
import { CardBack, CardFace } from "../cards/PlayingCard";

// ---------------------------------------------------------------------------
// Time helpers: everything on screen is a pure function of the film time.
// ---------------------------------------------------------------------------

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0 → 1 as t goes from a to b. */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const E = {
  linear: (p: number) => p,
  in: (p: number) => p * p * p,
  out: (p: number) => 1 - Math.pow(1 - p, 3),
  outQuint: (p: number) => 1 - Math.pow(1 - p, 5),
  inOut: (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  outBack: (p: number) => {
    const s = 1.6;
    return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
  },
  outExpo: (p: number) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
};

/** Eased progress of t through [a, b]. */
export const ep = (t: number, a: number, b: number, ease = E.out) => ease(prog(t, a, b));

/** Piecewise keyframes [[time, value], ...], eased per segment. */
export function kf(t: number, frames: [number, number][], ease = E.inOut) {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i];
    const [t0, v0] = frames[i - 1];
    if (t <= t1) return lerp(v0, v1, ease(prog(t, t0, t1)));
  }
  return frames[frames.length - 1][1];
}

/** Fade in over [a, a+fi], fade out over [b-fo, b]. */
export const vis = (t: number, a: number, b: number, fi = 0.4, fo = 0.4) => Math.min(prog(t, a, a + fi), 1 - prog(t, b - fo, b));

/** Small deterministic PRNG (same film every render). */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** A point along a quadratic arc from a to b that rises by `arc` px. */
export function arcPoint(ax: number, ay: number, bx: number, by: number, p: number, arc: number) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2 - arc;
  const q = 1 - p;
  return { x: q * q * ax + 2 * q * p * mx + p * p * bx, y: q * q * ay + 2 * q * p * my + p * p * by };
}

export const GOLD = "#e0bf74";
export const GOLD_DEEP = "#b48a3c";
export const IVORY = "#f8f2e4";
export const SEAL = "#a73827";
export const INK = "#17140f";
export const NIGHT = "#030806";

export const FONT = {
  display: "var(--font-shoulders), 'Arial Narrow', sans-serif",
  inline: "var(--font-shoulders-inline), var(--font-shoulders), sans-serif",
  serif: "var(--font-newsreader), Georgia, serif",
  mono: "var(--font-plex-mono), ui-monospace, monospace",
};

export const abs = (x: number, y: number, extra: CSSProperties = {}): CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  ...extra,
});

// ---------------------------------------------------------------------------
// Cards and chips
// ---------------------------------------------------------------------------

/** The Teexas logo card: the face revealed at the end of the film. */
function LogoFace({ w }: { w: number }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ borderRadius: "7%/5%", background: IVORY, border: `1px solid ${INK}`, boxShadow: "0 1px 0 rgba(0,0,0,.25)" }}
    >
      <div className="absolute" style={{ inset: "5%", borderRadius: "5%/3.5%", border: `1px solid rgba(180,138,60,.7)` }} />
      <div className="absolute flex items-center justify-center" style={{ inset: "12%", bottom: "24%" }}>
        <Rosette seed="logo-card" variant="medallion" lines={9} className="absolute w-full h-full" stroke={GOLD_DEEP} opacity={0.45} />
        <div className="relative" style={{ width: "62%", height: "62%" }}>
          <LogoMark className="w-full h-full" color={SEAL} title="Teexas" />
        </div>
      </div>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="absolute flex flex-col items-center"
          style={{ left: i ? undefined : "8%", right: i ? "8%" : undefined, top: i ? undefined : "4%", bottom: i ? "4%" : undefined, transform: i ? "rotate(180deg)" : undefined }}
        >
          <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: w * 0.17, color: SEAL, lineHeight: 1 }}>T</span>
          <div style={{ width: w * 0.11, height: w * 0.11, marginTop: w * 0.01 }}>
            <LogoMark className="w-full h-full" color={SEAL} title="" />
          </div>
        </div>
      ))}
      <div className="absolute left-0 right-0 text-center" style={{ bottom: "13%", fontFamily: FONT.inline, fontSize: w * 0.15, color: INK, letterSpacing: "0.06em" }}>
        TEEXAS
      </div>
    </div>
  );
}

export function LockBadge({ size = 30, open = 0, gold = false }: { size?: number; open?: number; gold?: boolean }) {
  const c = gold ? GOLD : IVORY;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="19" fill={INK} stroke={GOLD} strokeWidth="1.2" />
      <path
        d="M14 18v-4a6 6 0 0 1 12 0v4"
        fill="none"
        stroke={c}
        strokeWidth="2.4"
        strokeLinecap="round"
        transform={`translate(${open * 5} ${-open * 4}) rotate(${open * 18} 26 18)`}
      />
      <rect x="11.5" y="17.5" width="17" height="12.5" rx="2.2" fill={c} />
      <circle cx="20" cy="23" r="1.8" fill={INK} />
    </svg>
  );
}

export interface CardProps {
  x: number;
  y: number;
  w?: number;
  /** 0..51, or null for a plain back. */
  card?: number | null;
  logo?: boolean;
  /** 0 = face down, 1 = face up. */
  flip?: number;
  rot?: number;
  /** Extra spin around the vertical axis, degrees. */
  spin?: number;
  tilt?: number;
  /** 0 = on the felt, 1 = picked up (shadow drops away). */
  lift?: number;
  scale?: number;
  opacity?: number;
  /** Foil sheen sweep, 0..1 (off outside). */
  sheen?: number;
  glow?: number;
  dim?: number;
  lock?: number;
  lockOpen?: number;
  seed?: string;
  z?: number;
}

export function FilmCard({
  x,
  y,
  w = 120,
  card = null,
  logo = false,
  flip = 0,
  rot = 0,
  spin = 0,
  tilt = 0,
  lift = 0,
  scale = 1,
  opacity = 1,
  sheen = -1,
  glow = 0,
  dim = 0,
  lock = 0,
  lockOpen = 0,
  seed = "teexas-film",
  z,
}: CardProps) {
  if (opacity <= 0.002) return null;
  const h = w * 1.4;
  const ry = 180 * (1 - flip) + spin;
  // While a card turns, it rises off the felt.
  const turning = Math.sin(Math.PI * clamp(flip));
  const up = Math.max(lift, turning * 0.6);
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        opacity,
        zIndex: z,
        transform: `rotate(${rot}deg) scale(${scale * (1 + up * 0.06)})`,
        perspective: 1600,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: w * 0.07,
          background: "rgba(0,0,0,.6)",
          filter: `blur(${5 + up * 22}px)`,
          transform: `translate(${up * w * 0.1}px, ${6 + up * w * 0.28}px) scale(${1 - up * 0.1})`,
          opacity: 0.75 - up * 0.35,
        }}
      />
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateX(${tilt}deg) rotateY(${ry}deg)` }}>
        <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", fontSize: w * 0.3 }}>
          {logo ? <LogoFace w={w} /> : card !== null ? <CardFace card={card} highlight={false} /> : null}
          {glow > 0 && (
            <div
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: "8%/6%",
                boxShadow: `0 0 ${22 * glow}px ${5 * glow}px rgba(224,191,116,${0.75 * glow}), inset 0 0 0 2px rgba(224,191,116,${glow})`,
              }}
            />
          )}
          {dim > 0 && <div style={{ position: "absolute", inset: 0, borderRadius: "7%/5%", background: `rgba(3,8,6,${dim * 0.62})` }} />}
          {sheen > 0 && sheen < 1 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "7%/5%",
                overflow: "hidden",
                mixBlendMode: "screen",
                background: `linear-gradient(115deg, transparent ${sheen * 170 - 70}%, rgba(255,236,190,.85) ${sheen * 170 - 45}%, rgba(255,255,255,.95) ${sheen * 170 - 40}%, rgba(255,236,190,.6) ${sheen * 170 - 33}%, transparent ${sheen * 170 - 15}%)`,
              }}
            />
          )}
        </div>
        <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
          <CardBack seed={seed} />
        </div>
      </div>
      {lock > 0 && (
        <div style={{ position: "absolute", right: -w * 0.16, top: -w * 0.16, opacity: lock, transform: `scale(${0.6 + 0.4 * E.outBack(lock)})` }}>
          <LockBadge size={w * 0.34} open={lockOpen} gold={lockOpen > 0.5} />
        </div>
      )}
    </div>
  );
}

/** A loose pile of chips. */
export function ChipPile({ x, y, amount, size = 34, n = 3, opacity = 1, seed = 1 }: { x: number; y: number; amount: number; size?: number; n?: number; opacity?: number; seed?: number }) {
  if (opacity <= 0.002) return null;
  const r = rng(seed);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity }}>
      {Array.from({ length: n }).map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: (r() - 0.5) * size * 0.5 - size / 2,
            top: -i * size * 0.14 - size / 2 + (r() - 0.5) * 4,
            filter: "drop-shadow(0 3px 3px rgba(0,0,0,.55))",
          }}
        >
          <Chip amount={amount} size={size} />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Table pieces
// ---------------------------------------------------------------------------

export function SeatBadge({
  x,
  y,
  name,
  stack,
  you = false,
  opacity = 1,
  scale = 1,
  active = 0,
  folded = 0,
  w = 210,
}: {
  x: number;
  y: number;
  name: string;
  stack: string;
  you?: boolean;
  opacity?: number;
  scale?: number;
  active?: number;
  folded?: number;
  w?: number;
}) {
  if (opacity <= 0.002) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - 34,
        width: w,
        height: 68,
        opacity: opacity * (1 - folded * 0.45),
        transform: `scale(${scale})`,
        background: "#eee6d3",
        border: `1.5px solid ${INK}`,
        boxShadow: `3px 4px 0 ${INK}, 0 0 ${26 * active}px ${4 * active}px rgba(224,191,116,${0.7 * active})`,
        outline: active > 0.05 ? `2px solid rgba(224,191,116,${active})` : undefined,
        outlineOffset: 3,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 14px",
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 999,
          background: you ? SEAL : "#24503f",
          border: `1.5px solid ${INK}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <LogoMark className="w-[60%] h-[60%]" color={you ? IVORY : GOLD} title="" />
      </div>
      <div style={{ lineHeight: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 25, textTransform: "uppercase", color: INK, whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ fontFamily: FONT.mono, fontSize: 16, color: "#3d362b", marginTop: 6 }}>{stack}</div>
      </div>
    </div>
  );
}

/** The oval table: rail, gold rim and felt with a faint guilloche. */
export function Felt({ x, y, w, h, opacity = 1, scale = 1 }: { x: number; y: number; w: number; h: number; opacity?: number; scale?: number }) {
  if (opacity <= 0.002) return null;
  return (
    <div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, opacity, transform: `scale(${scale})` }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: "16px solid #3a2615",
          boxShadow: "0 0 0 2px #b48a3c, 0 0 0 5px #1b120a, 0 50px 90px -30px rgba(0,0,0,.95), inset 0 0 0 2px #b48a3c",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            overflow: "hidden",
            background: "radial-gradient(ellipse at 50% 40%, #17543f 0%, #0f3a2c 45%, #08261d 100%)",
          }}
        >
          <div style={{ position: "absolute", inset: "6%", borderRadius: "50%", border: "1px solid rgba(169,205,187,.14)" }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Rosette seed="film-felt" variant="lace" lines={18} className="w-[58%] aspect-square" stroke="rgba(169,205,187,.09)" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** A speech-tag for a betting action. */
export function ActionTag({ x, y, label, p }: { x: number; y: number; label: string; p: number }) {
  if (p <= 0.002 || p >= 0.998) return null;
  const a = Math.min(prog(p, 0, 0.12), 1 - prog(p, 0.8, 1));
  const lift = E.out(prog(p, 0, 0.2)) * 10;
  const fold = label === "Fold";
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y - lift,
        transform: "translate(-50%, -50%)",
        opacity: a,
        background: fold ? "#2a2a26" : INK,
        color: fold ? "#cfc7b4" : GOLD,
        border: `1px solid ${fold ? "#5a5546" : GOLD}`,
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: 22,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "5px 12px",
        whiteSpace: "nowrap",
        boxShadow: "0 8px 20px -8px rgba(0,0,0,.8)",
      }}
    >
      {label}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diagram pieces
// ---------------------------------------------------------------------------

export function ArchNode({
  x,
  y,
  w,
  h,
  kicker,
  title,
  lines = [],
  lit = 0,
  opacity = 1,
  icon,
  titleSize = 30,
  top = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  kicker: string;
  title: string;
  lines?: string[];
  lit?: number;
  opacity?: number;
  icon?: ReactNode;
  titleSize?: number;
  /** Content at the top (for nodes that hold other boxes). */
  top?: boolean;
}) {
  if (opacity <= 0.002) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        opacity,
        background: `linear-gradient(180deg, rgba(10,28,21,${0.92}) 0%, rgba(5,15,11,.94) 100%)`,
        border: `1px solid rgba(224,191,116,${0.28 + 0.72 * lit})`,
        boxShadow: `0 0 ${34 * lit}px ${2 * lit}px rgba(224,191,116,${0.35 * lit}), inset 0 0 ${40 * lit}px rgba(224,191,116,${0.07 * lit})`,
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        justifyContent: top ? "flex-start" : "center",
      }}
    >
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            width: 12,
            height: 12,
            borderColor: GOLD,
            borderStyle: "solid",
            borderWidth: `${i < 2 ? 2 : 0}px ${i % 2 ? 2 : 0}px ${i >= 2 ? 2 : 0}px ${i % 2 ? 0 : 2}px`,
            left: i % 2 ? undefined : -1,
            right: i % 2 ? -1 : undefined,
            top: i < 2 ? -1 : undefined,
            bottom: i >= 2 ? -1 : undefined,
            opacity: 0.5 + 0.5 * lit,
          }}
        />
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {icon}
        <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.14em", color: `rgba(224,191,116,${0.6 + 0.4 * lit})`, textTransform: "uppercase" }}>{kicker}</div>
      </div>
      <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: titleSize, color: lit > 0.5 ? "#fff4d8" : IVORY, textTransform: "uppercase", lineHeight: 1.02, marginTop: 6 }}>
        {title}
      </div>
      {lines.map((l) => (
        <div key={l} style={{ fontFamily: FONT.mono, fontSize: 16, color: "rgba(238,230,211,.72)", marginTop: 6, lineHeight: 1.25 }}>
          {l}
        </div>
      ))}
    </div>
  );
}

/** A connector drawn from a to b (draw: 0..1), with optional pulses (0..1 positions) and a label. */
export function Wire({
  a,
  b,
  draw = 1,
  pulses = [],
  label,
  labelAt = 0.5,
  labelOffset = -16,
  labelDx = 0,
  labelAnchor = "middle",
  opacity = 1,
  curve = 0,
  dashed = false,
  color = GOLD,
}: {
  a: [number, number];
  b: [number, number];
  draw?: number;
  pulses?: number[];
  label?: string;
  labelAt?: number;
  labelOffset?: number;
  labelDx?: number;
  labelAnchor?: "start" | "middle" | "end";
  opacity?: number;
  curve?: number;
  dashed?: boolean;
  color?: string;
}) {
  if (opacity <= 0.002 || draw <= 0) return null;
  const [ax, ay] = a;
  const [bx, by] = b;
  const len = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const mx = (ax + bx) / 2 + nx * curve;
  const my = (ay + by) / 2 + ny * curve;
  const at = (p: number) => {
    const q = 1 - p;
    return { x: q * q * ax + 2 * q * p * mx + p * p * bx, y: q * q * ay + 2 * q * p * my + p * p * by };
  };
  const d = `M${ax} ${ay} Q${mx} ${my} ${bx} ${by}`;
  const L = len * 1.15;
  const lp = at(labelAt);
  return (
    <g opacity={opacity}>
      <path d={d} fill="none" stroke={color} strokeOpacity={0.55} strokeWidth={1.6} strokeDasharray={dashed ? "6 7" : `${L} ${L}`} strokeDashoffset={dashed ? 0 : L * (1 - draw)} />
      {pulses
        .filter((p) => p > 0 && p < 1 && p <= draw)
        .map((p, i) => {
          const pt = at(p);
          return (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r={14} fill={color} opacity={0.18} />
              <circle cx={pt.x} cy={pt.y} r={6} fill="#fff1c9" />
            </g>
          );
        })}
      {label && draw > 0.6 && (
        <text
          x={lp.x + labelDx}
          y={lp.y + labelOffset}
          textAnchor={labelAnchor}
          style={{ fontFamily: FONT.mono, fontSize: 16, letterSpacing: "0.02em", fill: "rgba(238,230,211,.85)", opacity: prog(draw, 0.6, 1) }}
        >
          {label}
        </text>
      )}
    </g>
  );
}

/** Repeating pulse positions along a wire: n pulses per period, starting at `from`. */
export function pulseTrain(t: number, from: number, to: number, period = 1.2, n = 1) {
  if (t < from || t > to) return [];
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (((t - from) / period + i / n) % 1 + 1) % 1;
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Type
// ---------------------------------------------------------------------------

/**
 * Words that rise in one by one. `*gold*` marks words in gold.
 * Each word: opacity, a small lift and a slight blur clearing.
 */
export function Words({
  text,
  t,
  at,
  out = Infinity,
  x,
  y,
  size = 64,
  font = "serif",
  italic = false,
  weight = 400,
  color = IVORY,
  align = "center",
  width = 1600,
  stagger = 0.075,
  dur = 0.55,
  tracking = "0",
  upper = false,
  lineHeight = 1.12,
}: {
  text: string;
  t: number;
  at: number;
  out?: number;
  x: number;
  y: number;
  size?: number;
  font?: keyof typeof FONT;
  italic?: boolean;
  weight?: number;
  color?: string;
  align?: "center" | "left";
  width?: number;
  stagger?: number;
  dur?: number;
  tracking?: string;
  upper?: boolean;
  lineHeight?: number;
}) {
  if (t < at - 0.01 || t > out + 0.6) return null;
  const words = text.split(" ");
  const fadeOut = Number.isFinite(out) ? 1 - prog(t, out, out + 0.45) : 1;
  let gold = false;
  return (
    <div
      style={{
        position: "absolute",
        left: align === "center" ? x - width / 2 : x,
        top: y,
        width,
        textAlign: align,
        fontFamily: FONT[font],
        fontStyle: italic ? "italic" : "normal",
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        letterSpacing: tracking,
        textTransform: upper ? "uppercase" : "none",
        color,
        opacity: fadeOut,
      }}
    >
      {words.map((w, i) => {
        const start = w.startsWith("*");
        if (start) gold = true;
        const isGold = gold;
        if (w.endsWith("*")) gold = false;
        const clean = w.replace(/\*/g, "");
        const p = E.out(prog(t, at + i * stagger, at + i * stagger + dur));
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p,
              transform: `translateY(${(1 - p) * size * 0.35}px)`,
              filter: p < 1 ? `blur(${(1 - p) * 6}px)` : undefined,
              color: isGold ? GOLD : undefined,
              marginRight: "0.26em",
            }}
          >
            {clean}
          </span>
        );
      })}
    </div>
  );
}

/** Mono caption with a gold rule. */
export function Caption({ text, t, at, out, x, y, size = 22, align = "center", width = 1400, color = "rgba(238,230,211,.75)" }: { text: string; t: number; at: number; out: number; x: number; y: number; size?: number; align?: "center" | "left"; width?: number; color?: string }) {
  const a = vis(t, at, out, 0.45, 0.35);
  if (a <= 0.002) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: align === "center" ? x - width / 2 : x,
        top: y + (1 - E.out(prog(t, at, at + 0.5))) * 12,
        width,
        textAlign: align,
        opacity: a,
        fontFamily: FONT.mono,
        fontSize: size,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color,
      }}
    >
      {text}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Atmosphere
// ---------------------------------------------------------------------------

/** Film grain: a tile of noise, nudged every frame. */
export function Grain({ t, opacity = 0.09 }: { t: number; opacity?: number }) {
  const tile = useMemo(() => {
    if (typeof document === "undefined") return "";
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const img = g.createImageData(256, 256);
    const r = rng(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }, []);
  const f = Math.floor(t * 24);
  const r = rng(f + 11);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        backgroundImage: `url(${tile})`,
        backgroundPosition: `${Math.floor(r() * 256)}px ${Math.floor(r() * 256)}px`,
        opacity,
        mixBlendMode: "overlay",
        zIndex: 90,
      }}
    />
  );
}

export function Vignette({ strength = 1 }: { strength?: number }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 89,
        background: `radial-gradient(ellipse at 50% 46%, transparent 45%, rgba(0,0,0,${0.55 * strength}) 100%)`,
      }}
    />
  );
}

const SPOT = `radial-gradient(ellipse at 50% 50%, ${Array.from({ length: 16 }, (_, i) => {
  const r = i / 15;
  const a = Math.exp(-r * r * 4.2) * 0.95;
  const g = Math.round(24 + 70 * Math.exp(-r * r * 3));
  return `rgba(${Math.round(10 + 18 * (1 - r))},${g},${Math.round(20 + 52 * (1 - r))},${a.toFixed(3)}) ${(r * 72).toFixed(1)}%`;
}).join(", ")})`;

/** A soft pool of light on felt. */
export function Spotlight({ x, y, r, opacity }: { x: number; y: number; r: number; opacity: number }) {
  if (opacity <= 0.002) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - r,
        top: y - r * 0.8,
        width: r * 2,
        height: r * 1.6,
        opacity,
        background: SPOT,
      }}
    />
  );
}

/** Gold gradient for SVG fills (referenced as url(#film-gold)). */
export function GoldDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="film-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff1c9" />
          <stop offset="35%" stopColor="#e0bf74" />
          <stop offset="70%" stopColor="#b48a3c" />
          <stop offset="100%" stopColor="#f0d697" />
        </linearGradient>
      </defs>
    </svg>
  );
}
