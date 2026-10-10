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
  /** Play mode: idle (show the play button), loading (rendering the score), playing, ended. */
  const [mode, setMode] = useState<"off" | "idle" | "loading" | "playing" | "ended">("off");
  const startRef = useRef<() => void>(() => {});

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
      setMode("idle");
      setT(24.6); // the poster frame: the gold mark and the wordmark
      // The score, rendered once by scripts/film-render.mjs and mastered (-15 LUFS).
      const audio = new Audio("/film-score.m4a");
      audio.preload = "auto";
      startRef.current = async () => {
        setMode("loading");
        audio.currentTime = 0;
        try {
          await audio.play();
        } catch {
          setMode("idle");
          return;
        }
        setMode("playing");
        const tick = () => {
          const now = audio.currentTime;
          setT(Math.max(0, Math.min(DURATION - 0.01, now)));
          if (!audio.ended && now < DURATION) requestAnimationFrame(tick);
          else setMode("ended");
        };
        tick();
      };
    }
    return () => window.removeEventListener("resize", resize);
  }, []);

  if (!mounted) return <div style={{ background: "#000", width: "100vw", height: "100vh" }} />;
  const W = portrait ? 1080 : 1920;
  const H = portrait ? 1920 : 1080;
  return (
    <div style={{ background: "#000", width: "100vw", height: "100vh", overflow: "hidden" }}>
      <style>{`.film *, .film *::before, .film *::after { transition: none !important; animation: none !important; } nextjs-portal { display: none !important; }`}</style>
      <div style={{ position: "absolute", left: (window.innerWidth - W * fit) / 2, top: (window.innerHeight - H * fit) / 2, width: W, height: H, transform: `scale(${fit})`, transformOrigin: "0 0" }}>
        <Film t={t} portrait={portrait} />
      </div>
      {(mode === "idle" || mode === "loading" || mode === "ended") && (
        <button
          onClick={() => mode !== "loading" && startRef.current()}
          aria-label="Play the film with sound"
          style={{
            position: "fixed",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: "8vh",
            background: "linear-gradient(180deg, transparent 55%, rgba(0,0,0,.65))",
            color: "#f8f2e4",
            border: 0,
            cursor: mode === "loading" ? "progress" : "pointer",
          }}
        >
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              background: "#a73827",
              border: "1.5px solid #17140f",
              boxShadow: "4px 5px 0 #17140f",
              padding: "14px 26px",
              fontFamily: "var(--font-shoulders), sans-serif",
              fontWeight: 800,
              fontSize: 22,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {mode === "loading" ? "Loading…" : mode === "ended" ? "▶  Play again" : "▶  Play the film · 90 s · sound on"}
          </span>
        </button>
      )}
    </div>
  );
}
