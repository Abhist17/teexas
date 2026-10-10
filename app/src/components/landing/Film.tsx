"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Rosette } from "../brand/Rosette";

/** Opens the 90-second film (the /film page, drawn live with its score) in a pop-up. */
export function FilmButton({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPortrait(window.innerHeight > window.innerWidth * 1.15);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[95] bg-black/85 flex items-center justify-center p-3 sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-label="The Teexas film"
              className="relative w-full border-2 border-brass-light/60 bg-black shadow-[0_40px_120px_-20px_rgba(0,0,0,.9)]"
              style={portrait ? { maxWidth: "min(100%, calc((100dvh - 120px) * 9 / 16))", aspectRatio: "9 / 16" } : { maxWidth: "min(100%, calc((100dvh - 120px) * 16 / 9))", aspectRatio: "16 / 9" }}
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <iframe src={`/film?play=1${portrait ? "&aspect=916" : ""}`} title="The Teexas film" className="w-full h-full block" allow="autoplay" />
              <button
                onClick={() => setOpen(false)}
                className="absolute -top-11 right-0 t-label !text-[11px] text-paper border border-paper/50 px-3 py-1.5 hover:bg-paper hover:text-ink"
              >
                Close ✕
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The film, as a section: a framed still from the showdown and a play button. */
export function FilmBand() {
  return (
    <section className="night text-paper border-y-2 border-ink overflow-hidden relative">
      <Rosette seed="film-band" variant="lace" className="absolute -right-48 -top-48 w-[640px] h-[640px] text-brass-light/10 pointer-events-none" />
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-24 grid grid-cols-12 gap-y-10 lg:gap-x-10 items-center">
        <div className="col-span-12 lg:col-span-4">
          <div className="t-label text-brass-light">The film · 90 seconds</div>
          <h2 className="t-display text-[clamp(44px,5.6vw,80px)] mt-4">One hand, start to finish.</h2>
          <p className="mt-5 text-[18px] text-paper/80 leading-snug max-w-[38ch]">
            Watch a hand move through the system: the seat on Solana, the shuffle in the enclave, the cards only you can read,
            the showdown, the payout. Drawn from the game&apos;s own cards, with its own score.
          </p>
          <FilmButton className="btn btn-seal mt-8">▶ Watch the film</FilmButton>
        </div>
        <div className="col-span-12 lg:col-span-8">
          <FilmButton className="group relative block w-full text-left">
            <span className="block border-2 border-brass-light/50 shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/film-hand.jpg" alt="A showdown inside the TEE: your flush wins, the table and architecture panel lit up." width={1600} height={900} className="block w-full h-auto transition-transform duration-700 group-hover:scale-[1.02]" />
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-seal border-2 border-ink shadow-[4px_5px_0_var(--color-ink)] flex items-center justify-center text-paper text-[30px] sm:text-[34px] pl-1.5 transition-transform group-hover:scale-110">
                ▶
              </span>
            </span>
          </FilmButton>
        </div>
      </div>
    </section>
  );
}
