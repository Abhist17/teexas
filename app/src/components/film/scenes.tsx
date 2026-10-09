"use client";

import { useMemo } from "react";
import { LogoMark } from "../brand/Logo";
import { Rosette } from "../brand/Rosette";
import { Chip } from "../cards/Chip";
import { SUIT_PATHS } from "../cards/PlayingCard";
import {
  ActionTag,
  ArchNode,
  Caption,
  ChipPile,
  E,
  FONT,
  Felt,
  FilmCard,
  GOLD,
  INK,
  IVORY,
  LockBadge,
  SEAL,
  SeatBadge,
  Spotlight,
  Wire,
  Words,
  arcPoint,
  clamp,
  ep,
  kf,
  lerp,
  prog,
  pulseTrain,
  rng,
  vis,
} from "./kit";
import { CARDS, CLOSE, HAND, HOOK, MONTAGE, PROBLEM, REVEAL, TECH } from "./timeline";

export interface Ctx {
  t: number;
  W: number;
  H: number;
  /** 9:16 cut. */
  P: boolean;
}

const fmt = (n: number) => n.toLocaleString("en-US");

// ===========================================================================
// 0–7.5  HOOK · 7.5–11.5 the same card is taken by a server
// ===========================================================================

export function HeroCard({ t, W, H, P }: Ctx) {
  if (t > PROBLEM.b + 0.2) return null;
  const cx = W / 2;
  const cy = P ? H * 0.42 : H * 0.42;
  const w = P ? 300 : 250;
  // Spin in from the top-left and land face down.
  const p = prog(t, HOOK.spin, HOOK.land);
  const e = E.outQuint(p);
  const start = arcPoint(-w, -H * 0.15, cx, cy, e, -H * 0.05);
  let x = t < HOOK.spin ? -w * 2 : start.x;
  let y = t < HOOK.spin ? -H : start.y;
  let spin = (1 - e) * -1440;
  let rot = lerp(-48, -5, e) + kf(t, [[HOOK.land, 0], [HOOK.land + 0.35, 2], [HOOK.land + 0.9, 0]], E.out);
  let scale = lerp(1.7, 1, e) * kf(t, [[HOOK.land, 1], [HOOK.land + 0.12, 0.965], [HOOK.land + 0.45, 1]], E.out);
  let lift = 1 - e;
  let flip = 0;
  let opacity = 1;
  // Slow breathing while the hook line plays.
  const breathe = Math.sin((t - HOOK.land) * 1.4) * 2 * prog(t, HOOK.land + 0.5, HOOK.land + 1.5);
  y += breathe;

  // The dealer is a server: the card is carried into its window.
  const srv = serverPos({ t, W, H, P });
  const toSide = ep(t, PROBLEM.a + 0.05, PROBLEM.a + 0.7, E.inOut);
  const side = P ? { x: cx, y: H * 0.36 } : { x: W * 0.32, y: H * 0.5 };
  x = lerp(x, side.x, toSide);
  y = lerp(y, side.y, toSide);
  rot = lerp(rot, -3, toSide);
  const intoP = ep(t, PROBLEM.a + 1.0, PROBLEM.a + 1.7, E.inOut);
  const into = arcPoint(side.x, side.y, srv.wx, srv.wy, intoP, 60);
  if (intoP > 0) {
    x = into.x;
    y = into.y;
    scale = lerp(1, 0.46, intoP);
    lift = Math.sin(Math.PI * intoP) * 0.8;
    rot = lerp(-3, 0, intoP);
  }
  flip = ep(t, PROBLEM.a + 1.75, PROBLEM.a + 2.2, E.inOut);
  opacity = 1 - prog(t, PROBLEM.b - 0.35, PROBLEM.b);
  return (
    <>
      <FilmCard x={x} y={y} w={w} card={CARDS.you[0]} flip={flip} spin={spin} rot={rot} scale={scale} lift={lift} opacity={opacity} z={30} />
    </>
  );
}

export function Hook(c: Ctx) {
  const { t, W, H, P } = c;
  if (t > PROBLEM.a + 0.6) return null;
  const light = ep(t, 0.2, 1.8);
  return (
    <>
      <Spotlight x={W / 2} y={H * 0.44} r={P ? 760 : 900} opacity={light * (1 - prog(t, PROBLEM.a - 0.3, PROBLEM.a + 0.5) * 0.6)} />
      <Words
        t={t}
        at={HOOK.text}
        out={HOOK.out}
        text="Online poker asks you to *trust the dealer.*"
        x={W / 2}
        y={P ? H * 0.64 : H * 0.73}
        size={P ? 70 : 76}
        italic
        width={P ? 900 : 1500}
        stagger={0.11}
        dur={0.7}
      />
    </>
  );
}

// ===========================================================================
// 7.5–20  PROBLEM
// ===========================================================================

function serverPos({ W, H, P }: Ctx) {
  const x = P ? W / 2 : W * 0.66;
  const y = P ? H * 0.64 : H * 0.53;
  return { x, y, wx: x, wy: y - 70 };
}

function Server(c: Ctx) {
  const { t } = c;
  const a = vis(t, PROBLEM.a + 0.4, PROBLEM.b, 0.6, 0.35);
  if (a <= 0.002) return null;
  const { x, y, wx, wy } = serverPos(c);
  const slide = (1 - ep(t, PROBLEM.a + 0.4, PROBLEM.a + 1.1, E.outQuint)) * 160;
  const w = 330;
  const h = 520;
  const scan = prog(t, PROBLEM.a + 2.2, PROBLEM.a + 3.4);
  const eye = ep(t, PROBLEM.a + 2.0, PROBLEM.a + 2.5);
  const doorShut = ep(t, PROBLEM.a + 1.65, PROBLEM.a + 1.85, E.out);
  return (
    <>
    <div style={{ position: "absolute", inset: 0, opacity: a, transform: `translateX(${slide}px)`, zIndex: 20 }}>
      <div
        style={{
          position: "absolute",
          left: x - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          background: "linear-gradient(180deg, #121513 0%, #0a0c0b 100%)",
          border: "1px solid #2a2d29",
          boxShadow: "0 40px 80px -30px rgba(0,0,0,.95), inset 0 1px 0 rgba(255,255,255,.05)",
          zIndex: 20,
        }}
      >
        <div style={{ position: "absolute", top: 18, left: 0, right: 0, textAlign: "center", fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.3em", color: "rgba(224,191,116,.7)" }}>
          GAME SERVER
        </div>
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} style={{ position: "absolute", left: 40 + i * 41, top: 300, width: 2, height: 190, background: "linear-gradient(180deg, rgba(180,138,60,.55), rgba(180,138,60,.08))" }} />
        ))}
        {Array.from({ length: 4 }).map((_, i) => {
          const on = Math.sin(t * (5 + i * 1.7) + i) > 0.2;
          return <div key={i} style={{ position: "absolute", left: 40 + i * 22, top: h - 34, width: 8, height: 8, borderRadius: 9, background: on ? "#d65a3f" : "#3a1a14", boxShadow: on ? "0 0 8px #d65a3f" : undefined }} />;
        })}
      </div>
    </div>
    {/* The window's ring sits above the captured card (z 30). */}
    <div style={{ position: "absolute", inset: 0, opacity: a, transform: `translateX(${slide}px)`, zIndex: 31, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: wx - 105,
          top: wy - 105,
          width: 210,
          height: 210,
          borderRadius: 999,
          border: `5px solid ${GOLD}`,
          boxShadow: `0 0 0 10px #0a0c0b, 0 0 0 11px #2a2d29, inset 0 0 40px rgba(0,0,0,.9)`,
          zIndex: 40,
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, background: `rgba(10,12,11,${0.35 + doorShut * 0.1})` }} />
        {scan > 0 && scan < 1 && (
          <div style={{ position: "absolute", left: 0, right: 0, top: `${scan * 100}%`, height: 6, background: "linear-gradient(90deg, transparent, rgba(214,90,63,.95), transparent)", boxShadow: "0 0 16px rgba(214,90,63,.9)" }} />
        )}
      </div>
      <div style={{ position: "absolute", left: wx + 74, top: wy - 132, zIndex: 41, opacity: eye, transform: `scale(${0.6 + 0.4 * eye})` }}>
        <EyeIcon size={66} color="#d65a3f" />
      </div>
    </div>
    </>
  );
}

function EyeIcon({ size = 40, color = GOLD, look = 0 }: { size?: number; color?: string; look?: number }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 100 62" aria-hidden>
      <path d="M2 31C18 10 34 2 50 2s32 8 48 29C82 52 66 60 50 60S18 52 2 31Z" fill={INK} stroke={color} strokeWidth="4" />
      <circle cx={50 + look * 10} cy="31" r="16" fill={color} />
      <circle cx={50 + look * 10} cy="31" r="7" fill={INK} />
    </svg>
  );
}

function HexBand({ t, y, W, opacity }: { t: number; y: number; W: number; opacity: number }) {
  const rows = useMemo(() => {
    const r = rng(42);
    const hex = "0123456789abcdef";
    return Array.from({ length: 5 }, () => Array.from({ length: 160 }, () => hex[Math.floor(r() * 16)]).join("").replace(/(.{8})/g, "$1 "));
  }, []);
  if (opacity <= 0.002) return null;
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: y - 120, height: 240, overflow: "hidden", opacity }}>
      {rows.map((row, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 14 + i * 46,
            left: -((t * (40 + i * 9)) % 600) - 100,
            whiteSpace: "nowrap",
            fontFamily: FONT.mono,
            fontSize: 22,
            letterSpacing: "0.15em",
            color: "rgba(224,191,116,.16)",
          }}
        >
          {row}
        </div>
      ))}
    </div>
  );
}

export function Problem(c: Ctx) {
  const { t, W, H, P } = c;
  if (t < PROBLEM.a - 0.1 || t > PROBLEM.end + 0.1) return null;
  const head = P ? 170 : 92;
  const width = P ? 960 : 1600;
  const size = P ? 62 : 66;

  // Beat B: every card on a public ledger.
  const bIn = PROBLEM.b;
  const bA = vis(t, bIn, PROBLEM.c, 0.3, 0.35);
  const rowY = P ? H * 0.5 : H * 0.53;
  const shown = [CARDS.you[0], CARDS.you[1], CARDS.opp1[0], CARDS.opp1[1], CARDS.opp2[0]];
  const cw = P ? 150 : 140;
  const gap = P ? 0 : 168;

  // Beat C: cryptographic poker, slow.
  const cIn = PROBLEM.c;
  const cA = vis(t, cIn, PROBLEM.end, 0.3, 0.45);
  const sweep = ep(t, PROBLEM.end - 0.5, PROBLEM.end, E.in) * -W * 0.25;
  const lp = P ? { x: W / 2, y: H * 0.36 } : { x: W * 0.22, y: H * 0.55 };
  const rp = P ? { x: W / 2, y: H * 0.76 } : { x: W * 0.78, y: H * 0.55 };
  const mid = P ? { x: W / 2, y: H * 0.56 } : { x: W / 2, y: H * 0.55 };

  return (
    <>
      {/* Beat A */}
      <Server {...c} />
      <Words t={t} at={PROBLEM.a + 0.5} out={PROBLEM.b - 0.45} text="The dealer is a server." x={W / 2} y={head} size={size} italic width={width} />
      <Words t={t} at={PROBLEM.a + 1.9} out={PROBLEM.b - 0.45} text="*And the server sees every card.*" x={W / 2} y={head + size * 1.25} size={size} italic width={width} />
      <Caption t={t} at={PROBLEM.a + 2.5} out={PROBLEM.b - 0.3} text="2007 · an insider account watched players' hole cards" x={W / 2} y={P ? H - 210 : H - 120} size={P ? 22 : 24} width={P ? 980 : 1500} />

      {/* Beat B */}
      <HexBand t={t} y={rowY} W={W} opacity={bA * 0.9} />
      {shown.map((card, i) => {
        const st = bIn + 0.2 + i * 0.09;
        const pIn = ep(t, st, st + 0.5, E.outBack);
        const x = P ? W / 2 + (i - 2) * 170 * 0.98 : W / 2 + (i - 2) * gap;
        const y = rowY + (1 - pIn) * 120 + (P ? (i % 2) * 0 : 0);
        return (
          <FilmCard key={card} x={x} y={y} w={P ? 150 : cw} card={card} flip={1} opacity={bA * prog(t, st, st + 0.25)} rot={(i - 2) * 1.5} z={10} />
        );
      })}
      {Array.from({ length: 10 }).map((_, i) => {
        const ang = (i / 10) * Math.PI * 2 + 0.3;
        const rx = P ? 430 : 720;
        const ry = P ? 330 : 290;
        const st = bIn + 1.1 + i * 0.08;
        const a = Math.min(bA, ep(t, st, st + 0.3, E.outBack));
        if (a <= 0.01) return null;
        const ex = W / 2 + Math.cos(ang) * rx;
        const ey = rowY + Math.sin(ang) * ry;
        return (
          <div key={i} style={{ position: "absolute", left: ex - 26, top: ey - 16, opacity: a, transform: `scale(${0.5 + 0.5 * a})` }}>
            <EyeIcon size={52} color={GOLD} look={-Math.cos(ang) * 0.8} />
          </div>
        );
      })}
      <Words t={t} at={bIn + 0.25} out={PROBLEM.c - 0.45} text="Put it on a public chain?" x={W / 2} y={head} size={size} italic width={width} />
      <Words t={t} at={bIn + 1.45} out={PROBLEM.c - 0.45} text="*Now everyone sees every card.*" x={W / 2} y={head + size * 1.25} size={size} italic width={width} />
      <Caption t={t} at={bIn + 2.1} out={PROBLEM.c - 0.3} text="every account on a public chain is readable by anyone" x={W / 2} y={P ? H - 210 : H - 120} size={P ? 22 : 24} width={P ? 980 : 1500} />

      {/* Beat C */}
      <div style={{ position: "absolute", inset: 0, opacity: cA, transform: `translateX(${sweep}px)` }}>
        <SeatBadge x={lp.x} y={lp.y} name="Player A" stack="waiting…" opacity={ep(t, cIn + 0.1, cIn + 0.5)} />
        <SeatBadge x={rp.x} y={rp.y} name="Player B" stack="waiting…" opacity={ep(t, cIn + 0.2, cIn + 0.6)} />
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {[0, 1].map((k) => (
            <circle
              key={k}
              cx={mid.x}
              cy={mid.y}
              r={130 + k * 34}
              fill="none"
              stroke={GOLD}
              strokeOpacity={0.5 - k * 0.15}
              strokeWidth={2}
              strokeDasharray={k ? "4 14" : "26 12"}
              transform={`rotate(${(k ? -1 : 1) * t * 40} ${mid.x} ${mid.y})`}
            />
          ))}
          {/* Round trips, again and again. */}
          {Array.from({ length: 3 }).map((_, k) => {
            const period = 1.1;
            const ph = ((t - cIn - 0.5 + k * 0.37) / period) % 1;
            if (t < cIn + 0.5 || ph < 0) return null;
            const forward = Math.floor((t - cIn - 0.5 + k * 0.37) / period) % 2 === 0;
            const p = forward ? ph : 1 - ph;
            const x = lerp(lp.x, rp.x, p);
            const y = lerp(lp.y, rp.y, p) + Math.sin(p * Math.PI) * (P ? 0 : -150) * (k % 2 ? 1 : -1);
            const xx = P ? lp.x + Math.sin(p * Math.PI) * 300 * (k % 2 ? 1 : -1) : x;
            return <circle key={k} cx={xx} cy={y} r={7} fill="#fff1c9" opacity={0.9} />;
          })}
        </svg>
        <FilmCard x={mid.x} y={mid.y} w={P ? 140 : 130} flip={0} lock={ep(t, cIn + 0.3, cIn + 0.6)} opacity={ep(t, cIn, cIn + 0.4)} z={10} />
        <ClockDial x={mid.x} y={mid.y + (P ? 230 : 230)} t={t} from={cIn + 0.5} opacity={ep(t, cIn + 0.8, cIn + 1.2)} />
      </div>
      <Words t={t} at={cIn + 0.25} out={PROBLEM.end - 0.55} text="Cryptographic poker hides them…" x={W / 2} y={head} size={size} italic width={width} />
      <Words t={t} at={cIn + 1.45} out={PROBLEM.end - 0.55} text="*…but every move takes seconds.*" x={W / 2} y={head + size * 1.25} size={size} italic width={width} />
      <Caption t={t} at={cIn + 2.2} out={PROBLEM.end - 0.4} text="many round-trips for every single move" x={W / 2} y={P ? H - 210 : H - 120} size={P ? 22 : 24} width={P ? 980 : 1500} />
    </>
  );
}

function ClockDial({ x, y, t, from, opacity }: { x: number; y: number; t: number; from: number; opacity: number }) {
  if (opacity <= 0.002) return null;
  const ang = Math.max(0, t - from) * 50;
  return (
    <svg width={90} height={90} viewBox="0 0 90 90" style={{ position: "absolute", left: x - 45, top: y - 45, opacity }}>
      <circle cx="45" cy="45" r="40" fill={INK} stroke={GOLD} strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line key={i} x1="45" y1="9" x2="45" y2="14" stroke={GOLD} strokeWidth="2" transform={`rotate(${i * 30} 45 45)`} />
      ))}
      <line x1="45" y1="45" x2="45" y2="16" stroke="#fff1c9" strokeWidth="3" strokeLinecap="round" transform={`rotate(${ang} 45 45)`} />
      <circle cx="45" cy="45" r="4" fill={GOLD} />
    </svg>
  );
}

// ===========================================================================
// 20–30  REVEAL: chips become the mark
// ===========================================================================

function useSpadePoints(step: number) {
  return useMemo(() => {
    if (typeof document === "undefined") return [] as [number, number][];
    const g = document.createElement("canvas").getContext("2d")!;
    const spade = new Path2D(SUIT_PATHS.s);
    const pts: [number, number][] = [];
    for (let row = 0; row * step * 0.87 < 100; row++) {
      for (let col = 0; col * step < 100; col++) {
        const x = col * step + (row % 2 ? step / 2 : 0);
        const y = row * step * 0.87 + 4;
        const inKeyhole = Math.hypot(x - 50, y - 50) < 12.5 || (y > 50 && y < 74 && Math.abs(x - 50) < 5 + (y - 54) * 0.18);
        if (g.isPointInPath(spade, x, y) && !inKeyhole) pts.push([x, y]);
      }
    }
    return pts;
  }, [step]);
}

export function Reveal(c: Ctx) {
  const { t, W, H, P } = c;
  const pts = useSpadePoints(8);
  if (t < REVEAL.chips - 0.2 || t > 30.4) return null;
  const S = P ? 540 : 400;
  const cx = W / 2;
  const cy = P ? H * 0.32 : H * 0.33;
  const left = cx - S / 2;
  const top = cy - S / 2;
  const chipSize = S * 0.085;
  const out = ep(t, REVEAL.out, REVEAL.out + 0.7, E.inOut);
  const chipsA = 1 - prog(t, REVEAL.formed + 0.1, REVEAL.formed + 0.6);
  const markA = ep(t, REVEAL.formed - 0.05, REVEAL.formed + 0.45);
  const flash = kf(t, [[REVEAL.formed - 0.05, 0], [REVEAL.formed + 0.08, 1], [REVEAL.formed + 0.9, 0]], E.out);
  const sheen = prog(t, REVEAL.formed + 0.2, REVEAL.formed + 1.3);
  const glow = ep(t, REVEAL.formed + 0.3, REVEAL.formed + 1.4) * (0.75 + 0.25 * Math.sin(t * 2.2));
  const wordY = P ? H * 0.5 : H * 0.545;
  const tagY = P ? H * 0.665 : H * 0.765;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - out, transform: `scale(${1 - out * 0.08})` }}>
      <div
        style={{
          position: "absolute",
          left: cx - S,
          top: cy - S,
          width: S * 2,
          height: S * 2,
          background: "radial-gradient(circle, rgba(224,191,116,.16) 0%, rgba(224,191,116,.04) 38%, transparent 60%)",
          opacity: markA,
        }}
      />
      {/* The keyhole lights up from behind. */}
      <div
        style={{
          position: "absolute",
          left: left + S * 0.5 - S * 0.16,
          top: top + S * 0.56 - S * 0.16,
          width: S * 0.32,
          height: S * 0.32,
          borderRadius: 999,
          background: "radial-gradient(circle, rgba(255,241,201,.95) 0%, rgba(224,191,116,.6) 35%, transparent 70%)",
          opacity: glow,
        }}
      />
      <div style={{ position: "absolute", left, top, width: S, height: S, opacity: markA, filter: "drop-shadow(0 18px 30px rgba(0,0,0,.6))" }}>
        <LogoMark className="w-full h-full" color="url(#film-gold)" title="Teexas" />
        {sheen > 0 && sheen < 1 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              WebkitMaskImage: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='${SUIT_PATHS.s}'/></svg>`)}")`,
              WebkitMaskSize: "100% 100%",
              background: `linear-gradient(115deg, transparent ${sheen * 160 - 60}%, rgba(255,255,255,.8) ${sheen * 160 - 40}%, transparent ${sheen * 160 - 20}%)`,
              mixBlendMode: "screen",
            }}
          />
        )}
      </div>
      {chipsA > 0.002 &&
        pts.map(([px, py], i) => {
          const r = rng(i * 7 + 3);
          const ang = r() * Math.PI * 2;
          const dist = Math.max(W, H) * (0.7 + r() * 0.3);
          const st = REVEAL.chips + (i / pts.length) * 1.55 + r() * 0.15;
          const p = prog(t, st, st + 0.62);
          if (p <= 0) return null;
          const tx = left + (px / 100) * S;
          const ty = top + (py / 100) * S;
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy + Math.sin(ang) * dist;
          const pt = arcPoint(sx, sy, tx, ty, E.outQuint(p), 120);
          const land = kf(p, [[0.82, 1.25], [0.92, 0.92], [1, 1]], E.out);
          const amount = [10, 25, 500, 2500, 25, 2500, 10][Math.floor(r() * 7)];
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: pt.x - chipSize / 2,
                top: pt.y - chipSize / 2,
                opacity: chipsA,
                transform: `rotate(${(1 - p) * 540 * (r() > 0.5 ? 1 : -1)}deg) scale(${land})`,
                filter: "drop-shadow(0 3px 2px rgba(0,0,0,.6))",
              }}
            >
              <Chip amount={amount} size={chipSize} />
            </div>
          );
        })}
      {flash > 0 && <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% ${(cy / H) * 100}%, rgba(255,241,201,${0.5 * flash}) 0%, transparent 55%)` }} />}
      {/* Wordmark */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: wordY,
          textAlign: "center",
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: P ? 170 : 140,
          lineHeight: 1,
          letterSpacing: "0.14em",
          paddingLeft: "0.14em",
        }}
      >
        {"TEEXAS".split("").map((ch, i) => {
          const p = ep(t, REVEAL.word + i * 0.075, REVEAL.word + i * 0.075 + 0.55, E.outQuint);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: p,
                transform: `translateY(${(1 - p) * 40}px)`,
                filter: p < 1 ? `blur(${(1 - p) * 8}px)` : "drop-shadow(0 6px 18px rgba(0,0,0,.7))",
                backgroundImage: "linear-gradient(180deg, #fff4d8 0%, #e0bf74 55%, #b48a3c 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: wordY + (P ? 182 : 150),
          textAlign: "center",
          fontFamily: FONT.mono,
          fontSize: 22,
          letterSpacing: "0.6em",
          color: GOLD,
          opacity: ep(t, REVEAL.word + 0.7, REVEAL.word + 1.3),
        }}
      >
        HOLD&apos;EM
      </div>
      <Words t={t} at={REVEAL.tag} text="Nobody sees your cards." x={W / 2} y={tagY} size={P ? 60 : 58} italic width={P ? 980 : 1400} stagger={0.09} />
      <Words t={t} at={REVEAL.tag + 0.9} text="*Not even the house.*" x={W / 2} y={tagY + (P ? 76 : 72)} size={P ? 60 : 58} italic width={P ? 980 : 1400} stagger={0.12} />
      <Caption t={t} at={REVEAL.tag + 1.9} out={REVEAL.out + 0.4} text="Trustless No-Limit Hold'em · Solana · MagicBlock" x={W / 2} y={tagY + (P ? 190 : 168)} size={P ? 20 : 20} width={P ? 980 : 1400} color="rgba(224,191,116,.8)" />
    </div>
  );
}

// ===========================================================================
// 30–55  HOW A HAND PLAYS
// ===========================================================================

function handLayout(W: number, H: number, P: boolean) {
  if (P) {
    const T = { x: 540, y: 720, w: 990, h: 700 };
    return {
      T,
      seats: [
        { x: 540, y: 1010, name: "You" },
        { x: 250, y: 470, name: "Velvet Comet" },
        { x: 830, y: 470, name: "Brass Falcon" },
      ],
      holes: [
        [
          [495, 895],
          [585, 895],
        ],
        [
          [272, 575],
          [328, 575],
        ],
        [
          [752, 575],
          [808, 575],
        ],
      ],
      holeW: [104, 62, 62],
      board: (i: number) => [540 + (i - 2) * 96, 735] as [number, number],
      boardW: 86,
      deck: [540, 720] as [number, number],
      dealSpot: [905, 735] as [number, number],
      pot: [540, 600] as [number, number],
      muck: [700, 640] as [number, number],
      nodes: {
        browser: { x: 290, y: 1300, w: 470, h: 190 },
        solana: { x: 790, y: 1300, w: 470, h: 190 },
        rollup: { x: 290, y: 1530, w: 470, h: 190 },
        vrf: { x: 790, y: 1530, w: 470, h: 190 },
      },
      head: { x: 60, y: 110 },
      cap: { x: 540, y: 1700, w: 980 },
    };
  }
  const T = { x: 690, y: 585, w: 1080, h: 590 };
  return {
    T,
    seats: [
      { x: 690, y: 845, name: "You" },
      { x: 330, y: 360, name: "Velvet Comet" },
      { x: 1050, y: 360, name: "Brass Falcon" },
    ],
    holes: [
      [
        [640, 735],
        [740, 735],
      ],
      [
        [358, 462],
        [414, 462],
      ],
      [
        [966, 462],
        [1022, 462],
      ],
    ],
    holeW: [104, 62, 62],
    board: (i: number) => [650 + (i - 2) * 104, 590] as [number, number],
    boardW: 92,
    deck: [690, 590] as [number, number],
    dealSpot: [960, 600] as [number, number],
    pot: [650, 452] as [number, number],
    muck: [880, 470] as [number, number],
    nodes: {
      browser: { x: 1600, y: 215, w: 470, h: 150 },
      solana: { x: 1600, y: 420, w: 470, h: 150 },
      rollup: { x: 1600, y: 640, w: 470, h: 180 },
      vrf: { x: 1600, y: 870, w: 470, h: 150 },
    },
    head: { x: 80, y: 62 },
    cap: { x: 690, y: 985, w: 1100 },
  };
}

const STEPS: [number, string, string][] = [
  [30.4, "01", "Join"],
  [HAND.shuffle, "02", "Shuffle in the TEE"],
  [HAND.deal, "03", "Deal"],
  [HAND.bet, "04", "Bet"],
  [HAND.showdown, "05", "Showdown"],
  [HAND.settle, "06", "Settle on Solana"],
];

function StepHeader({ t, x, y, P }: { t: number; x: number; y: number; P: boolean }) {
  const a = vis(t, 30.3, 55.0, 0.5, 0.5);
  if (a <= 0.002) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: a, zIndex: 50 }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.3em", color: "rgba(224,191,116,.85)" }}>HOW A HAND PLAYS</div>
      <div style={{ position: "relative", height: P ? 96 : 90, width: P ? 980 : 1100, marginTop: 8 }}>
        {STEPS.map(([at, n, label], i) => {
          const next = STEPS[i + 1]?.[0] ?? 56;
          const pin = ep(t, at, at + 0.45, E.outQuint);
          const pout = ep(t, next - 0.05, next + 0.3, E.in);
          const a2 = Math.min(pin, 1 - pout);
          if (a2 <= 0.002) return null;
          return (
            <div
              key={n}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                opacity: a2,
                transform: `translateY(${(1 - pin) * 30 - pout * 30}px)`,
                display: "flex",
                alignItems: "baseline",
                gap: 18,
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ fontFamily: FONT.inline, fontSize: P ? 84 : 80, color: GOLD, lineHeight: 1 }}>{n}</span>
              <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: P ? 70 : 66, textTransform: "uppercase", color: IVORY, lineHeight: 1 }}>{label}</span>
            </div>
          );
        })}
      </div>
      <div
        style={{
          fontFamily: FONT.mono,
          fontSize: 19,
          letterSpacing: "0.1em",
          color: "rgba(238,230,211,.8)",
          marginTop: 10,
          opacity: vis(t, HAND.bet + 0.3, HAND.showdown, 0.4, 0.3),
          textTransform: "uppercase",
        }}
      >
        ~50 ms a move · no gas · no wallet popups
      </div>
    </div>
  );
}

function Panel({ t, L, P }: { t: number; L: ReturnType<typeof handLayout>; P: boolean }) {
  const a = vis(t, 30.2, 55.2, 0.6, 0.5);
  if (a <= 0.002) return null;
  const N = L.nodes;
  const flash = (times: number[], d = 0.45) => Math.max(0, ...times.map((x) => kf(t, [[x - 0.05, 0], [x + 0.05, 1], [x + d, 0]], E.out)));
  const acts = HAND.actions.map((x) => x.t);
  const lit = {
    browser: Math.max(vis(t, 30.8, 34.4, 0.3, 0.4) * 0.9, flash(acts, 0.5) * 0.85, vis(t, HAND.paid + 0.5, 55.5, 0.3, 0.3)),
    solana: Math.max(vis(t, HAND.buyIn + 0.7, 35.0, 0.3, 0.4), vis(t, HAND.wipe + 0.4, 55.5, 0.3, 0.3)),
    rollup: Math.max(vis(t, 35.0, 54.0, 0.3, 0.4) * 0.75, flash(acts, 0.5)),
    vrf: vis(t, HAND.vrf, HAND.vrf + 1.4, 0.2, 0.5),
  };
  const slideIn = (1 - ep(t, 30.2, 31.0, E.outQuint)) * (P ? 120 : 160);
  const edge = (k: keyof typeof N, side: "top" | "bottom" | "left" | "right", off = 0): [number, number] => {
    const n = N[k];
    if (side === "top") return [n.x + off, n.y - n.h / 2];
    if (side === "bottom") return [n.x + off, n.y + n.h / 2];
    if (side === "left") return [n.x - n.w / 2, n.y + off];
    return [n.x + n.w / 2, n.y + off];
  };
  const one = (from: number, d = 0.7) => (t >= from && t <= from + d ? [prog(t, from, from + d)] : []);
  const actPulses = HAND.actions.flatMap((x) => one(x.t - 0.15, 0.35));
  const wires = P
    ? {
        bs: [edge("browser", "right"), edge("solana", "left")] as const,
        sr: [edge("solana", "bottom", -120), edge("rollup", "right", -40)] as const,
        vr: [edge("vrf", "left"), edge("rollup", "right", 40)] as const,
        br: [edge("browser", "bottom"), edge("rollup", "top")] as const,
      }
    : {
        bs: [edge("browser", "bottom"), edge("solana", "top")] as const,
        sr: [edge("solana", "bottom"), edge("rollup", "top")] as const,
        vr: [edge("vrf", "top"), edge("rollup", "bottom")] as const,
        br: [edge("browser", "left", 30), edge("rollup", "left", -30)] as const,
      };
  return (
    <div style={{ position: "absolute", inset: 0, opacity: a, transform: P ? `translateY(${slideIn}px)` : `translateX(${slideIn}px)`, zIndex: 45 }}>
      <svg width={P ? 1080 : 1920} height={P ? 1920 : 1080} style={{ position: "absolute", inset: 0 }}>
        <Wire a={wires.bs[0] as [number, number]} b={wires.bs[1] as [number, number]} draw={ep(t, 31.2, 31.8)} pulses={[...one(HAND.buyIn, 0.8), ...one(HAND.paid, 0.8).map((p) => 1 - p)]} />
        <Wire a={wires.sr[0] as [number, number]} b={wires.sr[1] as [number, number]} draw={ep(t, 33.6, 34.3)} pulses={[...one(HAND.enclave, 0.8), ...one(HAND.wipe, 0.7).map((p) => 1 - p)]} curve={P ? 40 : 0} />
        <Wire a={wires.vr[0] as [number, number]} b={wires.vr[1] as [number, number]} draw={ep(t, 35.2, 35.8)} pulses={one(HAND.vrf, 0.7)} />
        <Wire a={wires.br[0] as [number, number]} b={wires.br[1] as [number, number]} draw={ep(t, 42.6, 43.2)} pulses={actPulses} curve={P ? 0 : 110} dashed={false} />
      </svg>
      <ArchNode {...N.browser} kicker="Your browser" title="Wallet + session key" lines={["Next.js · one signature to sit"]} lit={lit.browser} opacity={ep(t, 30.5, 31.0)} titleSize={P ? 30 : 28} />
      <ArchNode {...N.solana} kicker="Base layer" title="Solana" lines={["Anchor program · vault PDA"]} lit={lit.solana} opacity={ep(t, 30.7, 31.2)} titleSize={P ? 30 : 28} />
      <ArchNode
        {...N.rollup}
        kicker="MagicBlock Private ER"
        title="TEE · Intel TDX"
        lines={["table public · deck no readers", "hands: owner only"]}
        lit={lit.rollup}
        opacity={ep(t, 30.9, 31.4)}
        titleSize={P ? 30 : 28}
      />
      <ArchNode {...N.vrf} kicker="Randomness" title="MagicBlock VRF" lines={["mixed with player entropy"]} lit={lit.vrf} opacity={ep(t, 31.1, 31.6)} titleSize={P ? 30 : 28} />
    </div>
  );
}

export function Hand(c: Ctx) {
  const { t, W, H, P } = c;
  if (t < 29.8 || t > 55.8) return null;
  const L = handLayout(W, H, P);
  const tableIn = ep(t, 30.0, 30.9, E.outQuint);
  const tableOut = ep(t, 54.6, 55.5, E.inOut);
  const riverZoom = kf(t, [[HAND.river - 0.2, 1], [HAND.river + 0.7, 1.025], [HAND.showdown + 0.6, 1]], E.inOut);
  const sceneA = tableIn * (1 - tableOut);
  const scale = (0.94 + 0.06 * tableIn) * riverZoom * (1 - tableOut * 0.25);

  // Chips: stacks and pot over time.
  const done = HAND.actions.filter((a) => t >= a.t + 0.35);
  const pot = done.reduce((s, a) => s + a.chips, 0);
  const paid = (seat: number) => done.filter((a) => a.seat === seat).reduce((s, a) => s + a.chips, 0);
  const won = t >= HAND.settle + 0.6 ? pot : 0;
  const stack = (seat: number) => (t < HAND.join ? 1500 : 1500 - paid(seat) + (seat === 0 ? won : 0));

  const enclave = ep(t, HAND.enclave, HAND.enclave + 0.9, E.inOut);
  const wipe = ep(t, HAND.wipe, HAND.wipe + 0.6, E.inOut);
  const deckA = vis(t, HAND.deck, HAND.wipe + 0.5, 0.3, 0.5);
  const deckDrop = ep(t, HAND.deck, HAND.deck + 0.45, E.outBack);
  const toDeal = ep(t, HAND.deal, HAND.deal + 0.35, E.inOut);
  const deckX = lerp(L.deck[0], L.dealSpot[0], toDeal);
  const deckY = lerp(L.deck[1], L.dealSpot[1], toDeal) - (1 - deckDrop) * 60;
  const split = kf(t, [[HAND.riffle, 0], [HAND.riffle + 0.35, 1], [HAND.riffle + 0.55, 1], [HAND.riffle + 1.0, 0]], E.inOut);

  const seatPos = L.seats;
  const holeFor = (seat: number, k: number) => L.holes[seat][k] as [number, number];
  const order: [number, number][] = [
    [1, 0],
    [2, 0],
    [0, 0],
    [1, 1],
    [2, 1],
    [0, 1],
  ];

  const sdFlip = ep(t, HAND.showdown + 0.1, HAND.showdown + 0.6, E.inOut);
  const winGlow = ep(t, HAND.win, HAND.win + 0.4);
  const folded = ep(t, HAND.fold, HAND.fold + 0.45, E.inOut);
  const settleSlide = ep(t, HAND.settle, HAND.settle + 0.7, E.inOut);

  const activeSeat = (seat: number) => Math.max(0, ...HAND.actions.filter((a) => a.seat === seat).map((a) => kf(t, [[a.t - 0.35, 0], [a.t - 0.1, 1], [a.t + 0.3, 0]], E.out)));

  return (
    <>
      <div style={{ position: "absolute", inset: 0, opacity: sceneA, transform: `scale(${scale})`, transformOrigin: `${L.T.x}px ${L.T.y}px` }}>
        <Felt x={L.T.x} y={L.T.y} w={L.T.w} h={L.T.h} />
        {/* The enclave frame closes around the table. */}
        {enclave > 0 && (
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            {(() => {
              const pad = P ? 18 : 34;
              const x0 = L.T.x - L.T.w / 2 - pad;
              const y0 = L.T.y - L.T.h / 2 - pad - (P ? 120 : 26);
              const w0 = L.T.w + pad * 2;
              const h0 = L.T.h + pad * 2 + (P ? 180 : 60);
              const per = 2 * (w0 + h0);
              return (
                <>
                  <rect x={x0} y={y0} width={w0} height={h0} rx={18} fill={`rgba(224,191,116,${0.025 * enclave})`} stroke={GOLD} strokeOpacity={0.75} strokeWidth={1.6} strokeDasharray={`${per} ${per}`} strokeDashoffset={per * (1 - enclave)} />
                  <text x={x0 + w0 - 22} y={P ? y0 + h0 - 18 : y0 + 30} textAnchor="end" style={{ fontFamily: FONT.mono, fontSize: 17, letterSpacing: "0.2em", fill: GOLD, opacity: prog(enclave, 0.7, 1) * (1 - wipe * 0.4) }}>
                    PRIVATE EPHEMERAL ROLLUP · INTEL TDX
                  </text>
                </>
              );
            })()}
          </svg>
        )}

        {/* Seats */}
        {seatPos.map((s, i) => {
          const at = [31.3, 30.8, 31.0][i];
          const pop = ep(t, at, at + 0.5, E.outBack);
          return (
            <SeatBadge
              key={i}
              x={s.x}
              y={s.y}
              name={s.name}
              stack={`${fmt(stack(i))} chips`}
              you={i === 0}
              opacity={prog(t, at, at + 0.25)}
              scale={0.7 + 0.3 * pop}
              active={activeSeat(i)}
              folded={i === 2 ? folded : 0}
            />
          );
        })}

        {/* Join: one signature, buy-in to the vault, a session key. */}
        <Pill
          t={t}
          at={31.5}
          out={HAND.shuffle + 0.2}
          x={P ? seatPos[0].x : seatPos[0].x + 260}
          y={P ? seatPos[0].y + 90 : seatPos[0].y}
          text="Guest pass · 1 signature"
        />
        <KeyChip t={t} at={HAND.sessionKey} out={HAND.shuffle + 0.6} x={P ? seatPos[0].x - 165 : seatPos[0].x - 175} y={seatPos[0].y - 2} />

        {/* Entropy sparks from every seat into the deck. */}
        {seatPos.map((s, i) => {
          const p = prog(t, HAND.entropy + i * 0.08, HAND.entropy + 0.7 + i * 0.08);
          if (p <= 0 || p >= 1) return null;
          const pt = arcPoint(s.x, s.y, L.deck[0], L.deck[1], E.inOut(p), 80);
          return <Spark key={i} x={pt.x} y={pt.y} />;
        })}

        {/* The deck: shuffled, locked, dealt from, then wiped. */}
        {deckA > 0.002 &&
          Array.from({ length: 9 }).map((_, k) => {
            const half = k % 2 ? 1 : -1;
            const off = split * half * (P ? 64 : 76);
            const dealtOut = Math.floor(clamp((t - HAND.dealt[0]) / 0.22, 0, 6));
            if (k >= 9 - Math.min(dealtOut, 4) && t > HAND.deal) return null;
            return (
              <FilmCard
                key={k}
                x={deckX + off + k * 0.6}
                y={deckY - k * 2.2 - split * 30 * (k % 3 === 0 ? 1 : 0)}
                w={L.boardW}
                rot={split * half * 6}
                opacity={deckA * (1 - wipe)}
                seed="teexas-film"
                lock={k === 8 ? ep(t, HAND.lock, HAND.lock + 0.35) : 0}
                z={5}
              />
            );
          })}
        {/* VRF: randomness arrives at the deck. */}
        {(() => {
          const p = prog(t, HAND.vrf + 0.2, HAND.vrf + 0.85);
          if (p <= 0) return null;
          const fl = kf(t, [[HAND.vrf + 0.8, 0], [HAND.vrf + 0.9, 1], [HAND.vrf + 1.6, 0]], E.out);
          const pt = arcPoint(P ? 790 : 1360, P ? 1470 : 870, L.deck[0], L.deck[1], E.inOut(p), 160);
          return (
            <>
              {p < 1 && <Spark x={pt.x} y={pt.y} big />}
              {fl > 0 && (
                <div style={{ position: "absolute", left: L.deck[0] - 160, top: L.deck[1] - 160, width: 320, height: 320, borderRadius: 999, background: `radial-gradient(circle, rgba(255,241,201,${0.7 * fl}) 0%, rgba(224,191,116,${0.25 * fl}) 40%, transparent 70%)` }} />
              )}
            </>
          );
        })()}
        <Mono t={t} at={HAND.riffle - 0.15} out={HAND.deal - 0.1} x={L.deck[0]} y={L.deck[1] + (P ? 115 : 120)} size={P ? 21 : 23} text="seed = SHA-256( VRF ‖ player entropy ‖ hand # )" />

        {/* Hole cards */}
        {order.map(([seat, k], i) => {
          const st = HAND.dealt[i];
          const p = prog(t, st, st + 0.32);
          if (p <= 0) return null;
          const [tx, ty] = holeFor(seat, k);
          const pt = arcPoint(L.dealSpot[0], L.dealSpot[1], tx, ty, E.out(p), 70);
          const w = L.holeW[seat];
          const mine = seat === 0;
          const flip = mine ? ep(t, HAND.myFlip, HAND.myFlip + 0.5, E.inOut) : seat === 1 ? sdFlip : 0;
          const card = mine ? CARDS.you[k] : seat === 1 ? CARDS.opp1[k] : CARDS.opp2[k];
          const muck = seat === 2 ? folded : 0;
          const mx = lerp(pt.x, L.muck[0] + k * 12, muck);
          const my = lerp(pt.y, L.muck[1], muck);
          const isWin = mine && CARDS.winning.includes(card);
          const lockA = seat === 0 ? 0 : ep(t, 40.7, 41.0) * (seat === 1 ? 1 - prog(t, HAND.showdown + 0.6, HAND.showdown + 1.0) : 1);
          return (
            <FilmCard
              key={i}
              x={mx}
              y={my}
              w={w}
              card={card}
              flip={flip}
              spin={(1 - E.out(p)) * 360}
              rot={(k ? 6 : -6) * (1 - muck) + (1 - p) * 30}
              lift={1 - E.out(p)}
              glow={isWin ? winGlow : 0}
              dim={seat === 2 ? muck * 0.5 : seat === 1 ? winGlow * 0.6 : 0}
              sheen={mine ? prog(t, HAND.myFlip + 0.3, HAND.myFlip + 1.0) : seat === 1 ? prog(t, HAND.showdown + 0.4, HAND.showdown + 1.0) : -1}
              lock={lockA}
              lockOpen={seat === 1 ? ep(t, HAND.showdown, HAND.showdown + 0.35) : 0}
              opacity={1 - wipe}
              z={mine ? 20 : 15}
            />
          );
        })}

        {/* Board */}
        {CARDS.board.map((card, i) => {
          const st = i < 3 ? HAND.flop[i] : i === 3 ? HAND.turn : HAND.river;
          const slow = i === 4;
          const p = prog(t, st, st + 0.25);
          if (p <= 0) return null;
          const [tx, ty] = L.board(i);
          const x = lerp(L.dealSpot[0], tx, E.out(p));
          const y = lerp(L.dealSpot[1], ty, E.out(p));
          const flip = ep(t, st + 0.25, st + (slow ? 1.0 : 0.6), E.inOut);
          const isWin = CARDS.winning.includes(card);
          return (
            <FilmCard
              key={card}
              x={x}
              y={y}
              w={L.boardW}
              card={card}
              flip={flip}
              glow={isWin ? winGlow : 0}
              dim={!isWin ? winGlow * 0.7 : 0}
              sheen={prog(t, st + 0.45, st + (slow ? 1.4 : 1.0))}
              opacity={1 - wipe}
              z={12}
            />
          );
        })}

        {/* Bets slide to the pot. */}
        {HAND.actions.map((a, i) => {
          const s = seatPos[a.seat];
          const tagX = a.seat === 0 ? s.x + (P ? 250 : 255) : s.x;
          const tagY = a.seat === 0 ? s.y - (P ? 110 : 40) : s.y - 66;
          return (
            <div key={i}>
              <ActionTag x={tagX} y={tagY} label={a.label} p={prog(t, a.t - 0.1, a.t + 1.0)} />
              {a.chips > 0 &&
                (() => {
                  const p = prog(t, a.t, a.t + 0.4);
                  if (p <= 0 || p >= 1) return null;
                  const pt = arcPoint(s.x, s.y + (a.seat === 0 ? -60 : 50), L.pot[0], L.pot[1] + 40, E.inOut(p), 40);
                  return <ChipPile x={pt.x} y={pt.y} amount={a.chips >= 300 ? 500 : 25} n={a.chips >= 300 ? 4 : 2} size={32} seed={i + 5} />;
                })()}
            </div>
          );
        })}
        {pot > 0 &&
          (() => {
            const px = lerp(L.pot[0], seatPos[0].x, settleSlide);
            const py = lerp(L.pot[1] + 40, seatPos[0].y - 70, settleSlide);
            return (
              <>
                <ChipPile x={px - 26} y={py} amount={500} n={Math.min(6, 2 + Math.floor(pot / 400))} size={36} seed={3} opacity={1 - prog(t, HAND.settle + 0.6, HAND.settle + 0.9)} />
                <ChipPile x={px + 22} y={py + 4} amount={25} n={Math.min(5, 1 + Math.floor(pot / 500))} size={36} seed={9} opacity={1 - prog(t, HAND.settle + 0.6, HAND.settle + 0.9)} />
                <div
                  style={{
                    position: "absolute",
                    left: L.pot[0] - 90,
                    top: L.pot[1] - 30,
                    width: 180,
                    textAlign: "center",
                    opacity: 1 - settleSlide,
                    fontFamily: FONT.display,
                    fontWeight: 800,
                    fontSize: 24,
                    letterSpacing: "0.08em",
                    color: IVORY,
                  }}
                >
                  POT <span style={{ color: GOLD }}>{fmt(pot)}</span>
                </div>
              </>
            );
          })()}

        {/* Showdown labels */}
        <BigTag t={t} at={HAND.win} out={HAND.settle + 1.4} x={P ? seatPos[0].x + 255 : seatPos[0].x + 300} y={P ? seatPos[0].y - 20 : seatPos[0].y - 60} text="Flush · you win" />
        <SmallTag t={t} at={HAND.win + 0.2} out={HAND.settle + 0.4} x={seatPos[1].x} y={seatPos[1].y - 66} text="Two pair" />
      </div>

      <StepHeader t={t} x={L.head.x} y={L.head.y} P={P} />
      <Panel t={t} L={L} P={P} />

      {/* Captions under the table */}
      {(
        [
          [HAND.sessionKey, HAND.shuffle - 0.05, "A session key plays for you. It can never move your funds."],
          [HAND.enclave + 0.4, HAND.deck + 0.9, "Table, deck and every hand move into a sealed enclave."],
          [HAND.lock + 0.1, HAND.deal - 0.05, "The deck has no readers. Not even the house."],
          [HAND.myFlip + 0.35, HAND.bet - 0.05, "Your cards: readable by your key only."],
          [HAND.showdown + 0.6, HAND.settle - 0.05, "Showdown hands go public. Folded hands never do."],
          [HAND.settle + 0.35, 55.2, "Secrets wiped, then back to Solana. The vault pays the winner."],
        ] as [number, number, string][]
      ).map(([a, b, text]) => (
        <Caption key={text} t={t} at={a} out={b} text={text} x={L.cap.x} y={L.cap.y} size={P ? 23 : 24} width={L.cap.w} color="rgba(238,230,211,.9)" />
      ))}
    </>
  );
}

function Pill({ t, at, out, x, y, text }: { t: number; at: number; out: number; x: number; y: number; text: string }) {
  const a = vis(t, at, out, 0.35, 0.35);
  if (a <= 0.002) return null;
  const pop = ep(t, at, at + 0.45, E.outBack);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * pop})`,
        opacity: a,
        background: INK,
        border: `1px solid ${GOLD}`,
        color: GOLD,
        fontFamily: FONT.mono,
        fontSize: 18,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        padding: "8px 14px",
        whiteSpace: "nowrap",
        zIndex: 30,
      }}
    >
      {text}
    </div>
  );
}

function KeyChip({ t, at, out, x, y }: { t: number; at: number; out: number; x: number; y: number }) {
  const a = vis(t, at, out, 0.3, 0.35);
  if (a <= 0.002) return null;
  const pop = ep(t, at, at + 0.5, E.outBack);
  return (
    <div style={{ position: "absolute", left: x - 30, top: y - 30, opacity: a, transform: `scale(${0.4 + 0.6 * pop}) rotate(${(1 - pop) * -40}deg)`, zIndex: 30 }}>
      <svg width="60" height="60" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r="28" fill={INK} stroke={GOLD} strokeWidth="2" />
        <circle cx="22" cy="30" r="8" fill="none" stroke={GOLD} strokeWidth="4" />
        <path d="M30 30h16M40 30v7M46 30v5" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Spark({ x, y, big = false }: { x: number; y: number; big?: boolean }) {
  const r = big ? 16 : 8;
  return (
    <div
      style={{
        position: "absolute",
        left: x - r * 2,
        top: y - r * 2,
        width: r * 4,
        height: r * 4,
        borderRadius: 999,
        background: `radial-gradient(circle, #fff6dc 0%, rgba(224,191,116,.85) 25%, transparent 62%)`,
        zIndex: 35,
      }}
    />
  );
}

function Mono({ t, at, out, x, y, text, size = 22 }: { t: number; at: number; out: number; x: number; y: number; text: string; size?: number }) {
  const a = vis(t, at, out, 0.4, 0.3);
  if (a <= 0.002) return null;
  const chars = Math.floor(text.length * ep(t, at, at + 0.9, E.linear));
  return (
    <div
      style={{
        position: "absolute",
        left: x - 500,
        top: y,
        width: 1000,
        textAlign: "center",
        opacity: a,
        fontFamily: FONT.mono,
        fontSize: size,
        color: GOLD,
        letterSpacing: "0.04em",
        zIndex: 30,
        textShadow: "0 2px 10px rgba(0,0,0,.8)",
      }}
    >
      {text.slice(0, chars)}
      <span style={{ opacity: chars < text.length ? 1 : 0 }}>▍</span>
    </div>
  );
}

function BigTag({ t, at, out, x, y, text }: { t: number; at: number; out: number; x: number; y: number; text: string }) {
  const a = vis(t, at, out, 0.25, 0.4);
  if (a <= 0.002) return null;
  const pop = ep(t, at, at + 0.5, E.outBack);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`,
        opacity: a,
        background: `linear-gradient(180deg, #f0d697, ${GOLD})`,
        color: INK,
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: 34,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        padding: "8px 22px",
        whiteSpace: "nowrap",
        boxShadow: `0 0 40px rgba(224,191,116,.55), 4px 5px 0 ${INK}`,
        zIndex: 40,
      }}
    >
      {text}
    </div>
  );
}

function SmallTag({ t, at, out, x, y, text }: { t: number; at: number; out: number; x: number; y: number; text: string }) {
  return <ActionTag x={x} y={y} label={text} p={t < at ? 0 : t > out ? 1 : 0.15 + 0.6 * prog(t, at, out)} />;
}

// ===========================================================================
// 55–70  UNDER THE HOOD
// ===========================================================================

export function Tech(c: Ctx) {
  const { t, W, H, P } = c;
  if (t < 54.8 || t > 70.2) return null;
  const a = vis(t, 55.0, 70.0, 0.6, 0.45);
  const dimProof = 1 - ep(t, TECH.proof, TECH.proof + 0.6) * 0.93;
  const N = P
    ? {
        vrf: { x: 540, y: 400, w: 600, h: 130 },
        rollup: { x: 540, y: 820, w: 940, h: 440 },
        browser: { x: 285, y: 1300, w: 470, h: 330 },
        solana: { x: 795, y: 1300, w: 470, h: 330 },
        keeper: { x: 540, y: 1640, w: 980, h: 150 },
      }
    : {
        vrf: { x: 960, y: 232, w: 470, h: 120 },
        rollup: { x: 960, y: 580, w: 560, h: 420 },
        browser: { x: 235, y: 580, w: 350, h: 330 },
        solana: { x: 1685, y: 580, w: 350, h: 330 },
        keeper: { x: 960, y: 940, w: 800, h: 110 },
      };
  const appear = (at: number) => ep(t, at, at + 0.55, E.outQuint);
  const nodeA = {
    rollup: appear(TECH.draw),
    browser: appear(TECH.draw + 0.7),
    solana: appear(TECH.draw + 1.3),
    vrf: appear(TECH.draw + 1.9),
    keeper: appear(TECH.draw + 2.5),
  };
  const lit = (k: keyof typeof nodeA) => ep(t, TECH.pulses - 0.5, TECH.pulses + 0.4) * 0.75 + (k === "rollup" ? 0.25 : 0);
  const draw = (at: number) => ep(t, at, at + 0.7, E.inOut);
  const train = (period: number, n = 2, phase = 0) => pulseTrain(t + phase, TECH.pulses, TECH.proof + 0.5, period, n);
  const R = N.rollup;
  const B = N.browser;
  const S = N.solana;
  const V = N.vrf;
  const K = N.keeper;
  interface TechWire {
    a: number[];
    b: number[];
    label: string;
    at: number;
    pulses: number[];
    dx?: number;
    anchor?: "start" | "middle" | "end";
    off?: number;
  }
  const wires: TechWire[] = P
    ? [
        { a: [V.x, V.y + V.h / 2], b: [V.x, R.y - R.h / 2], label: "randomness", dx: 18, anchor: "start", at: TECH.draw + 2.2, pulses: train(1.4, 1) },
        { a: [B.x - 60, B.y - B.h / 2], b: [B.x - 60, R.y + R.h / 2], label: "act · ~50 ms", dx: -14, anchor: "end", at: TECH.draw + 1.0, pulses: train(0.9, 2) },
        { a: [B.x + 60, R.y + R.h / 2], b: [B.x + 60, B.y - B.h / 2], label: "your cards", dx: 14, anchor: "start", at: TECH.draw + 1.2, pulses: train(1.6, 1, 0.5) },
        { a: [S.x - 60, S.y - S.h / 2], b: [S.x - 60, R.y + R.h / 2], label: "delegate", dx: -14, anchor: "end", at: TECH.draw + 1.6, pulses: train(2.2, 1) },
        { a: [S.x + 60, R.y + R.h / 2], b: [S.x + 60, S.y - S.h / 2], label: "commit", dx: 14, anchor: "start", at: TECH.draw + 1.8, pulses: train(2.2, 1, 1.1) },
        { a: [K.x, K.y - K.h / 2], b: [K.x, R.y + R.h / 2], label: "", dx: 0, anchor: "middle", at: TECH.draw + 2.8, pulses: train(1.8, 1) },
      ]
    : [
        { a: [V.x, V.y + V.h / 2], b: [V.x, R.y - R.h / 2], label: "randomness", dx: 16, anchor: "start", at: TECH.draw + 2.2, pulses: train(1.4, 1), off: 0 },
        { a: [B.x + B.w / 2, R.y - 70], b: [R.x - R.w / 2, R.y - 70], label: "act · ~50 ms · no gas", at: TECH.draw + 1.0, pulses: train(0.9, 2) },
        { a: [R.x - R.w / 2, R.y + 70], b: [B.x + B.w / 2, R.y + 70], label: "your cards · token-gated", off: 36, at: TECH.draw + 1.2, pulses: train(1.6, 1, 0.5) },
        { a: [S.x - S.w / 2, R.y - 70], b: [R.x + R.w / 2, R.y - 70], label: "delegate · TEE only", at: TECH.draw + 1.6, pulses: train(2.2, 1) },
        { a: [R.x + R.w / 2, R.y + 70], b: [S.x - S.w / 2, R.y + 70], label: "commit · secrets wiped", off: 36, at: TECH.draw + 1.8, pulses: train(2.2, 1, 1.1) },
        { a: [K.x, K.y - K.h / 2], b: [K.x, R.y + R.h / 2], label: "crank", dx: 16, anchor: "start", at: TECH.draw + 2.8, pulses: train(1.8, 1) },
      ];
  return (
    <div style={{ position: "absolute", inset: 0, opacity: a }}>
      {/* Drafting grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.5 * dimProof,
          backgroundImage: "linear-gradient(rgba(224,191,116,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(224,191,116,.05) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />
      <div style={{ position: "absolute", inset: 0, opacity: dimProof }}>
        <div style={{ position: "absolute", left: P ? 60 : 80, top: P ? 100 : 56 }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 18, letterSpacing: "0.3em", color: "rgba(224,191,116,.85)", opacity: ep(t, 55.2, 55.8) }}>UNDER THE HOOD</div>
          <Words t={t} at={55.4} text="No game server. *The dealer is a program in a TEE.*" x={0} y={34} size={P ? 44 : 42} font="serif" italic align="left" width={P ? 960 : 1300} />
        </div>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {wires.map((w, i) => (
            <Wire
              key={i}
              a={w.a as [number, number]}
              b={w.b as [number, number]}
              draw={draw(w.at)}
              pulses={w.pulses}
              label={w.label || undefined}
              labelOffset={w.off ? w.off : w.dx ? 6 : -14}
              labelDx={w.dx ?? 0}
              labelAnchor={w.anchor ?? "middle"}
            />
          ))}
        </svg>
        <ArchNode {...V} kicker="Randomness" title="MagicBlock VRF" lines={["mixed with player entropy"]} lit={lit("vrf")} opacity={nodeA.vrf} titleSize={30} />
        <ArchNode
          {...B}
          kicker="Player"
          title="Your browser"
          lines={["Next.js 16 · React", "session key: this table only", "TEE auth token", "Intel TDX attestation check"]}
          lit={lit("browser")}
          opacity={nodeA.browser}
        />
        <ArchNode
          {...S}
          kicker="Base layer"
          title="Solana"
          lines={["Anchor program", "buy-ins · vault PDA", "settlement · leaderboard", "cash-game tickets"]}
          lit={lit("solana")}
          opacity={nodeA.solana}
        />
        <ArchNode {...K} kicker="Permissionless" title="Keeper + every browser at the table" lines={["deal · timeout · showdown · finish: anyone can crank"]} lit={lit("keeper")} opacity={nodeA.keeper} titleSize={26} />
        {/* The rollup and its three accounts */}
        <div style={{ position: "absolute", inset: 0, opacity: nodeA.rollup }}>
          <ArchNode {...R} kicker="MagicBlock · Intel TDX" title="Private Ephemeral Rollup" lines={["the dealer: a program in an enclave"]} lit={lit("rollup")} titleSize={P ? 40 : 34} top />
          {(
            [
              ["Table", "public", "eye"],
              ["Deck", "no readers", "lock"],
              ["Hands", "owner only", "key"],
            ] as const
          ).map(([name, rule, icon], i) => {
            const p = ep(t, TECH.draw + 1.4 + i * 0.25, TECH.draw + 1.9 + i * 0.25, E.outBack);
            const cw = P ? 270 : 170;
            const x = R.x + (i - 1) * (cw + 18) - cw / 2;
            const y = R.y - R.h / 2 + (P ? 200 : 175);
            return (
              <div
                key={name}
                style={{
                  position: "absolute",
                  left: x,
                  top: y,
                  width: cw,
                  height: P ? 170 : 150,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 20}px)`,
                  border: "1px solid rgba(224,191,116,.45)",
                  background: "rgba(224,191,116,.05)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                {icon === "eye" ? <EyeIcon size={46} color={GOLD} /> : icon === "lock" ? <LockBadge size={44} /> : <KeyGlyph />}
                <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 28, color: IVORY, textTransform: "uppercase", lineHeight: 1 }}>{name}</div>
                <div style={{ fontFamily: FONT.mono, fontSize: 16, color: GOLD, letterSpacing: "0.08em", textTransform: "uppercase" }}>{rule}</div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Proof */}
      <div style={{ position: "absolute", inset: 0, opacity: vis(t, TECH.proof, 70.0, 0.4, 0.4) }}>
        <Words t={t} at={TECH.proof + 0.1} text="We attacked our own tables." x={W / 2} y={P ? H * 0.34 : H * 0.29} size={P ? 74 : 76} font="display" weight={800} upper width={P ? 980 : 1600} />
        {(
          [
            ["A rogue program tried to copy a hidden hand", "403 · refused at the TEE gate"],
            ["An opponent asked the rollup for your cards", "null · not served"],
            ["The full test suite, run against the real TEE on devnet", "29 / 29 pass"],
          ] as const
        ).map(([q, a2], i) => {
          const at = TECH.proof + 0.7 + i * 0.55;
          const p = ep(t, at, at + 0.5, E.outQuint);
          const y = (P ? H * 0.46 : H * 0.45) + i * (P ? 150 : 96);
          return (
            <div
              key={q}
              style={{
                position: "absolute",
                left: P ? 60 : W / 2 - 720,
                width: P ? 960 : 1440,
                top: y,
                opacity: p,
                transform: `translateX(${(1 - p) * 40}px)`,
                display: "flex",
                flexDirection: P ? "column" : "row",
                justifyContent: "space-between",
                alignItems: P ? "flex-start" : "baseline",
                gap: P ? 8 : 24,
                borderBottom: "1px solid rgba(224,191,116,.3)",
                paddingBottom: 14,
              }}
            >
              <span style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: P ? 34 : 36, color: IVORY }}>{q}</span>
              <span style={{ fontFamily: FONT.mono, fontSize: P ? 26 : 28, color: GOLD, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>{a2}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KeyGlyph() {
  return (
    <svg width="46" height="46" viewBox="0 0 60 60">
      <circle cx="22" cy="30" r="10" fill="none" stroke={GOLD} strokeWidth="4" />
      <path d="M32 30h20M45 30v8M52 30v6" stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

// ===========================================================================
// 70–82.5  FEATURES MONTAGE
// ===========================================================================

const FEATURES: [string, string][] = [
  ["Cash games", "Sit in any empty seat with the chips you choose. Leave any time; your chips come back in SOL."],
  ["Robots with styles", "A maniac, a rock, a calling station, a gambler, a machine. Same TEE rules as you."],
  ["Throw a tomato", "Reactions, quick chat and throws. Each one a rollup move: free, about 50 ms."],
  ["Show your bluff", "Only your key can reveal your hand. The rabbit hunt shows what was coming."],
  ["Results on-chain", "Written to Solana at settlement. Winners mint a trophy NFT."],
];

export function Montage(c: Ctx) {
  const { t, W, H, P } = c;
  if (t < MONTAGE[0] - 0.1 || t > MONTAGE[5] + 0.1) return null;
  const i = clamp(Math.floor((t - MONTAGE[0]) / 2.5), 0, 4);
  const st = MONTAGE[i];
  const lt = t - st;
  const enter = ep(t, st, st + 0.35, E.outQuint);
  const leave = i < 4 ? ep(t, st + 2.3, st + 2.5, E.in) : ep(t, MONTAGE[5] - 0.35, MONTAGE[5], E.in);
  const [title, sub] = FEATURES[i];
  const stage = P ? { x: 540, y: 1180 } : { x: 1330, y: 560 };
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: stage.x - (P ? 520 : 560),
          top: stage.y - (P ? 520 : 420),
          width: P ? 1040 : 1120,
          height: P ? 1040 : 840,
          background: "radial-gradient(ellipse at 50% 50%, rgba(23,84,63,.55) 0%, rgba(8,38,29,.3) 45%, transparent 70%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: P ? 70 : 130,
          top: P ? 230 : 330,
          width: P ? 940 : 700,
          opacity: enter * (1 - leave),
          transform: `translateX(${(1 - enter) * 60 - leave * 60}px)`,
        }}
      >
        <div style={{ fontFamily: FONT.mono, fontSize: 20, letterSpacing: "0.3em", color: GOLD }}>{`0${i + 1} / 05`}</div>
        <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: P ? 108 : 104, lineHeight: 0.95, textTransform: "uppercase", color: IVORY, marginTop: 14 }}>{title}</div>
        <div style={{ width: 120 * enter, height: 4, background: GOLD, marginTop: 22 }} />
        <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontSize: P ? 40 : 36, lineHeight: 1.25, color: "rgba(238,230,211,.88)", marginTop: 22 }}>{sub}</div>
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: enter * (1 - leave), transform: `translateX(${(1 - enter) * 120 - leave * 120}px)` }}>
        {i === 0 && <MCash lt={lt} x={stage.x} y={stage.y} />}
        {i === 1 && <MRobots lt={lt} x={stage.x} y={stage.y} P={P} />}
        {i === 2 && <MThrow lt={lt} x={stage.x} y={stage.y} P={P} />}
        {i === 3 && <MShow lt={lt} x={stage.x} y={stage.y} P={P} />}
        {i === 4 && <MTrophy lt={lt} x={stage.x} y={stage.y} />}
      </div>
    </div>
  );
}

function MCash({ lt, x, y }: { lt: number; x: number; y: number }) {
  const sheet = ep(lt, 0.6, 0.95, E.outQuint) * (1 - ep(lt, 1.6, 1.85, E.in));
  const knob = ep(lt, 0.95, 1.35, E.inOut);
  const press = kf(lt, [[1.4, 1], [1.48, 0.95], [1.6, 1]], E.out);
  const seated = ep(lt, 1.75, 2.1, E.outBack);
  const ripple = prog(lt, 0.5, 0.9);
  return (
    <>
      {seated < 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: x - 140,
            top: y + 120,
            width: 280,
            height: 76,
            border: "2px dashed rgba(238,230,211,.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT.mono,
            fontSize: 18,
            letterSpacing: "0.14em",
            color: "rgba(238,230,211,.85)",
          }}
        >
          TAKE THIS SEAT
        </div>
      ) : (
        <SeatBadge x={x} y={y + 158} name="You" stack="1,500 chips" you scale={0.7 + 0.3 * seated} opacity={seated} />
      )}
      {ripple > 0 && ripple < 1 && <div style={{ position: "absolute", left: x - 60 * ripple, top: y + 158 - 60 * ripple, width: 120 * ripple, height: 120 * ripple, borderRadius: 999, border: `3px solid rgba(224,191,116,${1 - ripple})` }} />}
      {seated > 0.5 && <ChipPile x={x + 160} y={y + 150} amount={500} n={4} size={38} opacity={seated} seed={4} />}
      {sheet > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: x - 230,
            top: y - 250 + (1 - sheet) * 120,
            width: 460,
            opacity: sheet,
            background: "#eee6d3",
            border: `1.5px solid ${INK}`,
            boxShadow: `6px 7px 0 ${INK}`,
            padding: "22px 26px",
          }}
        >
          <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.2em", color: "#645c4e" }}>BUY IN · SEAT 3</div>
          <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 72, color: INK, lineHeight: 1, marginTop: 8 }}>
            {fmt(Math.round(lerp(400, 1500, knob) / 20) * 20)} <span style={{ fontSize: 26 }}>CHIPS</span>
          </div>
          <div style={{ position: "relative", height: 8, background: "rgba(23,20,15,.15)", marginTop: 18 }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${lerp(10, 55, knob)}%`, background: SEAL }} />
            <div style={{ position: "absolute", left: `${lerp(10, 55, knob)}%`, top: -8, width: 24, height: 24, marginLeft: -12, borderRadius: 999, background: SEAL, border: `2px solid ${INK}` }} />
          </div>
          <div
            style={{
              marginTop: 22,
              background: INK,
              color: IVORY,
              textAlign: "center",
              fontFamily: FONT.display,
              fontWeight: 800,
              fontSize: 26,
              letterSpacing: "0.06em",
              padding: "12px 0",
              transform: `scale(${press})`,
            }}
          >
            BUY IN &amp; SIT DOWN
          </div>
        </div>
      )}
    </>
  );
}

const ROBOTS: [string, string][] = [
  ["Elektro", "The machine"],
  ["Sparko", "Maniac"],
  ["Trylon", "The rock"],
  ["Perisphere", "Calling station"],
  ["Futurama", "Gambler"],
];

function MRobots({ lt, x, y, P }: { lt: number; x: number; y: number; P: boolean }) {
  return (
    <>
      {ROBOTS.map(([name, style], i) => {
        const p = ep(lt, 0.1 + i * 0.16, 0.6 + i * 0.16, E.outBack);
        const row = i < 3 ? 0 : 1;
        const col = i < 3 ? i - 1 : i - 3.5;
        const bx = x + col * (P ? 330 : 300);
        const by = y - 110 + row * 190;
        return (
          <div key={name} style={{ position: "absolute", left: bx - 140, top: by - 60, width: 280, opacity: prog(lt, 0.1 + i * 0.16, 0.35 + i * 0.16), transform: `translateY(${(1 - p) * 40}px) scale(${0.85 + 0.15 * p})` }}>
            <div
              style={{
                background: "#1b1710",
                border: `1px solid ${GOLD}`,
                padding: "16px 18px",
                display: "flex",
                alignItems: "center",
                gap: 14,
                boxShadow: "0 20px 40px -20px rgba(0,0,0,.9)",
              }}
            >
              <div style={{ width: 58, height: 58, flexShrink: 0 }}>
                <Rosette seed={`bot-${name}`} variant="medallion" lines={6} className="w-full h-full" stroke={GOLD} />
              </div>
              <div>
                <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 30, textTransform: "uppercase", color: IVORY, lineHeight: 1 }}>{name}</div>
                <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, marginTop: 6 }}>{style}</div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

function MThrow({ lt, x, y, P }: { lt: number; x: number; y: number; P: boolean }) {
  const a = { x: x - (P ? 270 : 300), y: y + 120 };
  const b = { x: x + (P ? 270 : 300), y: y - 110 };
  const tom = prog(lt, 0.35, 0.95);
  const splat = prog(lt, 0.95, 2.4);
  const crown = prog(lt, 1.35, 1.95);
  const crowned = prog(lt, 1.95, 2.5);
  const tp = arcPoint(a.x, a.y, b.x, b.y, E.inOut(tom), 220);
  const cp = arcPoint(b.x, b.y, a.x, a.y - 90, E.inOut(crown), 240);
  return (
    <>
      <SeatBadge x={a.x} y={a.y} name="You" stack="1,740 chips" you />
      <SeatBadge x={b.x} y={b.y} name="Sparko" stack="2,260 chips" />
      {tom > 0 && tom < 1 && <div style={{ position: "absolute", left: tp.x - 32, top: tp.y - 32, fontSize: 64, lineHeight: 1, transform: `rotate(${tom * 720}deg)` }}>🍅</div>}
      {splat > 0 && (
        <div style={{ position: "absolute", left: b.x - 80, top: b.y - 70, width: 160, height: 140, opacity: 1 - prog(splat, 0.7, 1), transform: `scale(${E.outBack(prog(splat, 0, 0.15))}) translateY(${splat * 14}px)` }}>
          <svg viewBox="0 0 100 100" width="160" height="140">
            <path d="M50 14c8 0 9 12 17 10s14-6 15 3-9 11-6 18 14 9 9 18-14 2-18 9 2 16-8 16-6-12-14-12-16 9-20 1 6-12 1-18-16-6-14-15 13-4 14-12-8-14 1-17 13 7 23-1z" fill="#c4321f" />
          </svg>
        </div>
      )}
      {crown > 0 && crown < 1 && <div style={{ position: "absolute", left: cp.x - 32, top: cp.y - 32, fontSize: 64, lineHeight: 1 }}>👑</div>}
      {crowned > 0 && (
        <>
          <div style={{ position: "absolute", left: a.x - 38, top: a.y - 130, fontSize: 76, lineHeight: 1, filter: "drop-shadow(0 0 14px #f4c84a)", transform: `translateY(${Math.sin(lt * 6) * 3}px)` }}>👑</div>
          {Array.from({ length: 7 }).map((_, k) => {
            const ang = (k / 7) * Math.PI * 2;
            const p = prog(crowned, k * 0.08, k * 0.08 + 0.5);
            return (
              <div key={k} style={{ position: "absolute", left: a.x + Math.cos(ang) * 90 * p - 8, top: a.y - 92 + Math.sin(ang) * 60 * p - 8, color: "#f4c84a", fontSize: 18, opacity: Math.sin(Math.PI * p) }}>
                ✦
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function MShow({ lt, x, y, P }: { lt: number; x: number; y: number; P: boolean }) {
  const flip = ep(lt, 0.4, 0.85, E.inOut);
  const ribbon = ep(lt, 0.85, 1.2, E.outBack);
  const w = P ? 150 : 130;
  return (
    <>
      {[CARDS.opp2[0], CARDS.opp2[1]].map((card, k) => (
        <FilmCard key={card} x={x - 75 + k * 150 - (P ? 0 : 0)} y={y - 150} w={w} card={card} flip={flip} rot={k ? 5 : -5} sheen={prog(lt, 0.7, 1.4)} />
      ))}
      {ribbon > 0 && (
        <div
          style={{
            position: "absolute",
            left: x,
            top: y - 150 + w * 0.85,
            transform: `translate(-50%, -50%) scale(${ribbon})`,
            background: GOLD,
            color: INK,
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 28,
            padding: "6px 18px",
            letterSpacing: "0.08em",
            boxShadow: `4px 5px 0 ${INK}`,
            whiteSpace: "nowrap",
          }}
        >
          SHOWN BY CHOICE
        </div>
      )}
      {[CARDS.board[0], CARDS.board[1], CARDS.board[2], CARDS.board[3], CARDS.board[4]].map((card, i) => {
        const real = i < 3;
        const p = ep(lt, real ? 0.2 + i * 0.08 : 1.2 + (i - 3) * 0.2, real ? 0.6 + i * 0.08 : 1.6 + (i - 3) * 0.2, E.outBack);
        return (
          <FilmCard key={card} x={x + (i - 2) * 112} y={y + 210} w={96} card={card} flip={real ? 1 : p} opacity={real ? p : 0.55 * p} dim={real ? 0 : 0.4} />
        );
      })}
      <div
        style={{
          position: "absolute",
          left: x - 400,
          width: 800,
          top: y + 300,
          textAlign: "center",
          fontFamily: FONT.mono,
          fontSize: 18,
          letterSpacing: "0.16em",
          color: GOLD,
          opacity: ep(lt, 1.4, 1.8),
        }}
      >
        🐇 RABBIT HUNT · WHAT WOULD HAVE COME
      </div>
    </>
  );
}

function MTrophy({ lt, x, y }: { lt: number; x: number; y: number }) {
  const drop = ep(lt, 0.15, 0.7, E.outBack);
  const stamp = ep(lt, 0.55, 0.8, E.outBack);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - 190,
          top: y - 300 + (1 - drop) * -80,
          width: 380,
          height: 530,
          opacity: prog(lt, 0.15, 0.4),
          transform: `rotate(${(1 - drop) * -8 + 2}deg)`,
          background: "#eee6d3",
          border: `1.5px solid ${INK}`,
          boxShadow: `8px 10px 0 ${INK}, 0 40px 80px -30px rgba(0,0,0,.9)`,
          padding: 26,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.24em", color: "#645c4e" }}>TEEXAS TROPHIES</div>
        <div style={{ position: "relative", width: 230, height: 230, marginTop: 22 }}>
          <Rosette seed="trophy-film" variant="ring" lines={10} className="absolute w-full h-full" stroke="#b48a3c" />
          <div style={{ position: "absolute", inset: "24%" }}>
            <LogoMark className="w-full h-full" color={SEAL} title="" />
          </div>
        </div>
        <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 54, color: INK, marginTop: 18, lineHeight: 1 }}>WINNER</div>
        <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: "0.12em", color: "#645c4e", marginTop: 12 }}>METAPLEX CORE · DEVNET</div>
      </div>
      {stamp > 0 && (
        <div
          style={{
            position: "absolute",
            left: x + 70,
            top: y + 90,
            width: 150,
            height: 150,
            borderRadius: 999,
            border: `4px solid ${SEAL}`,
            color: SEAL,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 30,
            letterSpacing: "0.06em",
            transform: `rotate(-14deg) scale(${1.6 - 0.6 * stamp})`,
            opacity: stamp * 0.92,
            textAlign: "center",
            lineHeight: 1,
          }}
        >
          ON
          <br />
          CHAIN
        </div>
      )}
    </>
  );
}

// ===========================================================================
// 82.5–90  CLOSE
// ===========================================================================

export function Close({ t, W, H, P }: Ctx) {
  if (t < CLOSE.cardIn - 0.3) return null;
  const cx = W / 2;
  const cy = P ? H * 0.38 : H * 0.39;
  const w = P ? 420 : 300;
  const p = prog(t, CLOSE.cardIn, CLOSE.land);
  const e = E.outQuint(p);
  const pt = arcPoint(W + w, -H * 0.1, cx, cy, e, -H * 0.08);
  const flip = ep(t, CLOSE.flip, CLOSE.flipped, E.inOut);
  const glow = ep(t, CLOSE.flipped, CLOSE.flipped + 1.0) * (0.55 + 0.15 * Math.sin(t * 2));
  const black = ep(t, CLOSE.out, 90, E.inOut);
  const land = kf(t, [[CLOSE.land, 1], [CLOSE.land + 0.12, 0.965], [CLOSE.land + 0.45, 1]], E.out);
  const ty = P ? H * 0.64 : H * 0.735;
  return (
    <>
      <Spotlight x={cx} y={cy} r={P ? 760 : 900} opacity={ep(t, CLOSE.cardIn - 0.3, CLOSE.land)} />
      <div
        style={{
          position: "absolute",
          left: cx - w * 1.4,
          top: cy - w * 1.4,
          width: w * 2.8,
          height: w * 2.8,
          background: "radial-gradient(circle, rgba(224,191,116,.22) 0%, rgba(224,191,116,.06) 35%, transparent 60%)",
          opacity: glow,
        }}
      />
      <FilmCard
        x={pt.x}
        y={pt.y}
        w={w}
        logo
        flip={flip}
        spin={(1 - e) * 1080}
        rot={lerp(35, 0, e)}
        scale={lerp(1.5, 1, e) * land}
        lift={1 - e}
        sheen={prog(t, CLOSE.flipped - 0.2, CLOSE.flipped + 0.9)}
        glow={glow * 0.6}
        z={30}
      />
      <Words t={t} at={CLOSE.cta} text="Play free on devnet." x={W / 2} y={ty} size={P ? 62 : 56} italic width={P ? 980 : 1400} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: ty + (P ? 92 : 82),
          textAlign: "center",
          fontFamily: FONT.mono,
          fontSize: P ? 50 : 46,
          letterSpacing: "0.04em",
          color: GOLD,
          opacity: ep(t, CLOSE.cta + 0.5, CLOSE.cta + 1.0),
          transform: `translateY(${(1 - ep(t, CLOSE.cta + 0.5, CLOSE.cta + 1.0)) * 16}px)`,
        }}
      >
        teexas.vercel.app
      </div>
      <Caption t={t} at={CLOSE.cta + 1.0} out={95} text="Built on MagicBlock · Solana" x={W / 2} y={ty + (P ? 180 : 160)} size={20} width={P ? 980 : 1400} color="rgba(238,230,211,.7)" />
      {black > 0 && <div style={{ position: "absolute", inset: 0, background: "#000", opacity: black, zIndex: 95 }} />}
    </>
  );
}
