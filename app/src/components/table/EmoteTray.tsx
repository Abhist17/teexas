"use client";

import { EMOTES } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ignoreShortcut } from "@/lib/keys";

const COOLDOWN_MS = 1500;

/**
 * Table reactions. Each one is a rollup transaction signed by the session key:
 * free, ~50 ms, and visible to everyone at the table.
 */
export function EmoteTray({
  onEmote,
  inHeader = false,
  keys = true,
}: {
  onEmote: (code: number) => Promise<unknown>;
  /** Phones: a small button in the table's top bar, tray opening downward. */
  inHeader?: boolean;
  /** Listen for number keys (only one tray on the page should). */
  keys?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cooling, setCooling] = useState(false);
  const last = useRef(0);

  const send = (code: number) => {
    if (Date.now() - last.current < COOLDOWN_MS) return;
    last.current = Date.now();
    setCooling(true);
    setTimeout(() => setCooling(false), COOLDOWN_MS);
    setOpen(false);
    onEmote(code).catch(() => {});
  };

  // Number keys 1–8 send a reaction without opening the tray.
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (ignoreShortcut(e)) return;
      const n = Number(e.key);
      if (n >= 1 && n <= EMOTES.length) send(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);

  const tray = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, x: inHeader ? 0 : 12, y: inHeader ? -6 : 0 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: inHeader ? 0 : 12, y: inHeader ? -6 : 0 }}
          className={`flex flex-wrap justify-end gap-1 bg-felt-night/95 border border-brass/50 p-1.5 ${
            inHeader ? "absolute right-0 top-full mt-2 w-[184px] z-50" : "max-w-[calc(100vw-90px)]"
          }`}
          role="menu"
          aria-label="Send a reaction"
        >
          {EMOTES.map((e, i) => (
            <button
              key={e}
              role="menuitem"
              onClick={() => send(i)}
              className="w-10 h-10 text-[22px] hover:bg-paper/10 active:scale-90 transition-transform"
              title={`Send ${e} (key ${i + 1})`}
            >
              {e}
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
  if (inHeader) {
    return (
      <div className="relative">
        <button
          onClick={() => setOpen((o) => !o)}
          disabled={cooling}
          aria-expanded={open}
          aria-label="Reactions"
          className="t-label !text-[12px] leading-none border border-paper/40 px-2 py-1 disabled:opacity-50"
        >
          {open ? "×" : "☺"}
        </button>
        {tray}
      </div>
    );
  }
  return (
    <div className="absolute right-3 sm:right-5 bottom-3 z-20 flex items-center gap-2">
      {tray}
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={cooling}
        aria-expanded={open}
        aria-label="Reactions"
        className="w-11 h-11 rounded-full paper text-ink border border-ink text-[20px] flex items-center justify-center shadow-[2px_3px_0_var(--color-ink)] disabled:opacity-50 hover:-translate-y-0.5 transition-transform"
        title="Reactions · keys 1–8"
      >
        {open ? "×" : "☺"}
      </button>
    </div>
  );
}
