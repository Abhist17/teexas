"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { PlayingCard } from "../cards/PlayingCard";

// card = suit * 13 + rank (suits c d h s, ranks 2..A)
const c = (rank: string, suit: "c" | "d" | "h" | "s") => "cdhs".indexOf(suit) * 13 + "23456789TJQKA".indexOf(rank);

const RANKINGS: [string, string, number[]][] = [
  ["Straight flush", "Five in a row, same suit", [c("A", "s"), c("K", "s"), c("Q", "s"), c("J", "s"), c("T", "s")]],
  ["Four of a kind", "Four cards of one rank", [c("K", "c"), c("K", "d"), c("K", "h"), c("K", "s"), c("7", "d")]],
  ["Full house", "Three of a kind plus a pair", [c("Q", "c"), c("Q", "d"), c("Q", "h"), c("9", "s"), c("9", "d")]],
  ["Flush", "Five of the same suit", [c("A", "h"), c("J", "h"), c("8", "h"), c("5", "h"), c("2", "h")]],
  ["Straight", "Five in a row, any suits", [c("T", "c"), c("9", "d"), c("8", "h"), c("7", "s"), c("6", "c")]],
  ["Three of a kind", "Three cards of one rank", [c("7", "c"), c("7", "d"), c("7", "h"), c("K", "s"), c("2", "d")]],
  ["Two pair", "Two different pairs", [c("J", "c"), c("J", "d"), c("4", "h"), c("4", "s"), c("A", "c")]],
  ["One pair", "Two cards of one rank", [c("T", "h"), c("T", "s"), c("A", "d"), c("8", "c"), c("3", "h")]],
  ["High card", "None of the above", [c("A", "c"), c("Q", "d"), c("9", "h"), c("6", "s"), c("3", "c")]],
];

export function HowToPlay({ open, onClose, cash = false }: { open: boolean; onClose: () => void; cash?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] bg-ink/70 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal
            aria-label="How to play"
            className="paper frame text-ink w-full max-w-[880px] p-6 sm:p-8 my-6"
            initial={{ y: 24 }}
            animate={{ y: 0 }}
            exit={{ y: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="t-label text-seal">{cash ? "Cash game" : <>Sit &amp; Go</>} · No-Limit Texas Hold&apos;em</div>
                <h2 className="t-display text-[46px] mt-1">How to play</h2>
              </div>
              <button onClick={onClose} className="t-label !text-[11px] border border-ink px-3 py-2 hover:bg-ink hover:text-paper">
                Close
              </button>
            </div>

            <div className="mt-6 grid sm:grid-cols-3 gap-5 text-[15px] leading-snug">
              <div className="border-t-2 border-ink pt-3">
                <div className="font-display font-extrabold uppercase text-[19px]">The goal</div>
                <p className="mt-1 text-ink-soft">
                  {cash
                    ? "Win chips. Sit in any empty seat with the chips you choose; blinds never change. Leave between hands whenever you like, and your chips are paid back to your wallet."
                    : "Everyone starts with the same chips. Blinds rise every few hands. The last player holding chips wins the prize pool."}
                </p>
              </div>
              <div className="border-t-2 border-ink pt-3">
                <div className="font-display font-extrabold uppercase text-[19px]">A hand</div>
                <p className="mt-1 text-ink-soft">You get two private cards. Five shared cards arrive in three rounds (flop, turn, river). Your best five of the seven make your hand.</p>
              </div>
              <div className="border-t-2 border-ink pt-3">
                <div className="font-display font-extrabold uppercase text-[19px]">Your turn</div>
                <p className="mt-1 text-ink-soft">
                  <kbd className="t-label">F</kbd> fold · <kbd className="t-label">C</kbd> check or call · <kbd className="t-label">R</kbd> raise ·{" "}
                  <kbd className="t-label">A</kbd> picks all-in, then <kbd className="t-label">R</kbd>. The ring around your seat is the shot
                  clock. After a hand, <kbd className="t-label">S</kbd> shows your cards; <kbd className="t-label">1</kbd>–<kbd className="t-label">8</kbd>{" "}
                  send a reaction, and the ☺ button can also chat or throw a 🍅 at someone. If a hand ends early, the rabbit hunt
                  shows the cards that would have come. Let the clock run out and you&apos;re marked away: the table checks or folds for you, never waits,
                  until you press I&apos;m back.
                </p>
              </div>
            </div>

            <h3 className="t-label text-ink-faint mt-7">Hand rankings · best to worst</h3>
            <ol className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
              {RANKINGS.map(([name, hint, cards], i) => (
                <li key={name} className="flex items-center gap-3 border-b border-ink/10 pb-2">
                  <span className="t-serial !text-[11px] w-5">{i + 1}</span>
                  <div className="flex -space-x-1.5">
                    {cards.map((card, k) => (
                      <PlayingCard key={k} card={card} size="xs" delay={0} />
                    ))}
                  </div>
                  <div className="leading-tight">
                    <div className="font-display font-bold uppercase text-[16px]">{name}</div>
                    <div className="text-[12px] text-ink-faint">{hint}</div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-6 bg-ink text-paper p-4 text-[14px] leading-snug">
              <span className="t-label text-brass-light">Why nobody can cheat · </span>
              Your two cards are readable only by your key, inside a MagicBlock TEE. The deck is readable by no one. Open the{" "}
              <strong>Proof</strong> tab and try to peek at anyone&apos;s cards: the enclave refuses.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
