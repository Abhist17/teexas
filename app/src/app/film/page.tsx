"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { drawRosettesNow } from "@/components/brand/Rosette";
import { Film } from "@/components/film/Film";
import { renderScoreWav } from "@/components/film/score";
import { DURATION } from "@/components/film/timeline";

declare global {
  interface Window {
    __film?: { ready: boolean; duration: number; setTime: (t: number) => Promise<void>; audio: () => Promise<string> };
  }
}

/**
 * The Teexas explainer film. `?aspect=916` for the 9:16 cut, `?t=12.5` to
 * hold a frame, `?play=1` to play it with sound. scripts/film-render.mjs
 * drives `window.__film` to render every frame to video.
 */
export default function FilmPage() {
  const [t, setT] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [fit, setFit] = useState(1);
  const playing = useRef(false);

  useEffect(() => {
    drawRosettesNow();
    const q = new URLSearchParams(window.location.search);
    const P = q.get("aspect") === "916";
    setPortrait(P);
    if (q.get("t")) setT(Number(q.get("t")));
    const W = P ? 1080 : 1920;
    const H = P ? 1920 : 1080;
    const resize = () => setFit(q.get("capture") ? 1 : Math.min(window.innerWidth / W, window.innerHeight / H));
    resize();
    window.addEventListener("resize", resize);
    setMounted(true);
    window.__film = {
      ready: false,
      duration: DURATION,
      setTime: (next: number) =>
        new Promise((done) => {
          flushSync(() => setT(next));
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }),
      audio: () => renderScoreWav(),
    };
    document.fonts.ready.then(() => setTimeout(() => window.__film && (window.__film.ready = true), 400));

    if (q.get("play")) {
      playing.current = true;
      let ctx: AudioContext | null = null;
      const start = async () => {
        window.removeEventListener("pointerdown", start);
        const wav = await renderScoreWav();
        ctx = new AudioContext();
        const buf = await ctx.decodeAudioData(Uint8Array.from(atob(wav), (ch) => ch.charCodeAt(0)).buffer);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        const t0 = ctx.currentTime + 0.1;
        src.start(t0);
        const tick = () => {
          if (!ctx) return;
          setT(Math.max(0, ctx.currentTime - t0));
          if (ctx.currentTime - t0 < DURATION) requestAnimationFrame(tick);
        };
        tick();
      };
      window.addEventListener("pointerdown", start);
    }
    return () => window.removeEventListener("resize", resize);
  }, []);

  if (!mounted) return <div style={{ background: "#000", width: "100vw", height: "100vh" }} />;
  const W = portrait ? 1080 : 1920;
  const H = portrait ? 1920 : 1080;
  return (
    <div style={{ background: "#000", width: "100vw", height: "100vh", overflow: "hidden" }}>
      <style>{`.film *, .film *::before, .film *::after { transition: none !important; animation: none !important; } nextjs-portal { display: none !important; }`}</style>
      <div style={{ width: W, height: H, transform: `scale(${fit})`, transformOrigin: "0 0" }}>
        <Film t={t} portrait={portrait} />
      </div>
    </div>
  );
}
