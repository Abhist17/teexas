"use client";

import { CHATS, EMOTES, THROWS, chatCode, throwCode } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ignoreShortcut } from "@/lib/keys";

const COOLDOWN_MS = 1500;
type Tab = "react" | "say" | "throw";

/**
 * Table reactions: emojis over your seat, quick-chat phrases, and items thrown
 * at another player. Each one is a rollup transaction signed by the session
 * key: free, ~50 ms, and seen by everyone at the table.
 */
export function EmoteTray({
  onEmote,
  targets = [],
  inHeader = false,
  keys = true,
}: {
  onEmote: (code: number) => Promise<unknown>;
  /** Players you can throw at (everyone else still at the table). */
  targets?: { seat: number; name: string }[];
  /** Phones: a small button in the table's top bar, tray opening downward. */
  inHeader?: boolean;
  /** Listen for number keys (only one tray on the page should). */
  keys?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("react");
  const [item, setItem] = useState<number | null>(null);
  const [cooling, setCooling] = useState(false);
  const last = useRef(0);

  const send = (code: number) => {
    if (Date.now() - last.current < COOLDOWN_MS) return;
    last.current = Date.now();
    setCooling(true);
    setTimeout(() => setCooling(false), COOLDOWN_MS);
    setOpen(false);
    setItem(null);
    onEmote(code).catch(() => {});
  };

  // Number keys 1–8 send an emoji without opening the tray.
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

  const tabButton = (t: Tab, label: string) => (
    <button
      key={t}
      role="tab"
      aria-selected={tab === t}
      onClick={() => {
        setTab(t);
        setItem(null);
      }}
      className={`flex-1 t-label !text-[12px] py-1.5 border-b-2 ${tab === t ? "border-brass-light text-brass-light" : "border-transparent text-paper/65"}`}
    >
      {label}
    </button>
  );

  const tray = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: inHeader ? -6 : 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: inHeader ? -6 : 6 }}
          className={`w-[272px] bg-felt-night border border-brass/50 p-2 text-paper shadow-[0_12px_30px_-10px_rgb(var(--shade)/.8)] absolute right-0 z-50 ${
            inHeader ? "top-full mt-2" : "bottom-full mb-2"
          }`}
          role="dialog"
          aria-label="Reactions"
        >
          <div className="flex gap-1 mb-2" role="tablist">
            {tabButton("react", "React")}
            {tabButton("say", "Say")}
            {tabButton("throw", "Throw")}
          </div>

          {tab === "react" && (
            <div className="grid grid-cols-4 gap-1">
              {EMOTES.map((e, i) => (
                <button
                  key={e}
                  onClick={() => send(i)}
                  className="h-11 text-[24px] hover:bg-paper/10 active:scale-90 transition-transform"
                  title={`Send ${e} (key ${i + 1})`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}

          {tab === "say" && (
            <div className="grid grid-cols-2 gap-1">
              {CHATS.map((c, i) => (
                <button
                  key={c}
                  onClick={() => send(chatCode(i))}
                  className="text-left text-[14px] leading-tight px-2 py-2 border border-paper/15 hover:border-brass-light hover:text-brass-light"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {tab === "throw" &&
            (targets.length === 0 ? (
              <p className="t-fine text-paper/70 px-1 py-2">Nobody else is at the table.</p>
            ) : item === null ? (
              <>
                <p className="t-label !text-[12px] text-paper/60 mb-1.5 px-0.5">Pick something to throw</p>
                <div className="grid grid-cols-5 gap-1">
                  {THROWS.map((t, i) => (
                    <button key={t} onClick={() => setItem(i)} className="h-11 text-[26px] hover:bg-paper/10 active:scale-90 transition-transform">
                      {t}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="t-label !text-[12px] text-paper/60 mb-1.5 px-0.5 flex items-center gap-2">
                  <span className="text-[18px] !tracking-normal">{THROWS[item]}</span> at who?
                  <button onClick={() => setItem(null)} className="ml-auto underline">
                    back
                  </button>
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {targets.map((t) => (
                    <button
                      key={t.seat}
                      onClick={() => send(throwCode(item, t.seat))}
                      className="text-left font-display font-bold uppercase text-[15px] truncate px-2 py-2 border border-paper/15 hover:border-brass-light hover:text-brass-light"
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </>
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
    <div className="absolute right-3 sm:right-5 bottom-3 z-20">
      <div className="relative">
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
    </div>
  );
}
