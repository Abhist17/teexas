"use client";

import { GoldDefs, Grain, NIGHT, Vignette, ep, vis } from "./kit";
import { Close, Hand, HeroCard, Hook, Montage, Problem, Reveal, Tech, type Ctx } from "./scenes";

/**
 * The Teexas film: a pure function of time. `t` in seconds (0–90);
 * `portrait` renders the 9:16 cut (1080×1920) instead of 16:9 (1920×1080).
 */
export function Film({ t, portrait = false }: { t: number; portrait?: boolean }) {
  const W = portrait ? 1080 : 1920;
  const H = portrait ? 1920 : 1080;
  const c: Ctx = { t, W, H, P: portrait };
  // A slow camera drift keeps still moments alive.
  const drift = Math.sin(t * 0.21) * 4;
  return (
    <div className="film" style={{ position: "relative", width: W, height: H, overflow: "hidden", background: NIGHT, fontKerning: "normal" }}>
      <GoldDefs />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at 50% 42%, #0a1c15 0%, #050d0a 55%, #020504 100%)",
          opacity: 0.85 + 0.15 * vis(t, 29.8, 55.4),
        }}
      />
      <div style={{ position: "absolute", inset: 0, transform: `translate(${drift}px, ${drift * 0.6}px)` }}>
        <Hook {...c} />
        <Problem {...c} />
        <HeroCard {...c} />
        <Reveal {...c} />
        <Hand {...c} />
        <Tech {...c} />
        <Montage {...c} />
        <Close {...c} />
      </div>
      <Vignette strength={1 - 0.3 * ep(t, 55, 56) + 0.3 * ep(t, 69.5, 70.5)} />
      <Grain t={t} />
    </div>
  );
}
