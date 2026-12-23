"use client";

import { decodeEmote, type SeatState, type TableState } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { chips } from "@/lib/format";
import { sfx } from "@/lib/sounds";
import { currentHandName, describeFull } from "@/lib/poker";
import { Rosette } from "../brand/Rosette";
import { PlayingCard } from "../cards/PlayingCard";

export interface SeatProps {
  seat: SeatState;
  table: TableState;
  name: string;
  isMe: boolean;
  isBot: boolean;
  cards: number[] | null;
  /** Cards that make up the winning hand at showdown. */
  winning?: Set<number>;
  chainNow: () => number;
  compact?: boolean;
  /** A robot's playing style, shown under its name. */
  style?: string;
  /** A short phone screen: smaller hole cards. */
  tight?: boolean;
}

/** Speech bubble for the seat's latest reaction (replays on every new one). */
function EmoteBubble({ seat, compact }: { seat: SeatState; compact?: boolean }) {
  const [bubble, setBubble] = useState<{ code: number; key: number } | null>(null);
  const last = useRef<number | null>(null);
  useEffect(() => {
    const first = last.current === null;
    const changed = last.current !== seat.emoteCount;
    last.current = seat.emoteCount;
    if (first || !changed) return;
    const e = decodeEmote(seat.emote);
    // Thrown items fly across the table instead (TableScene draws them).
    if (!e || e.kind === "throw") return;
    setBubble({ code: seat.emote, key: Date.now() });
    sfx.pop();
    const t = setTimeout(() => setBubble(null), e.kind === "chat" ? 3600 : 2800);
    return () => clearTimeout(t);
  }, [seat.emoteCount, seat.emote]);
  return (
    <AnimatePresence>
      {bubble && (
        <motion.div
          key={bubble.key}
          initial={{ opacity: 0, y: 10, scale: 0.4 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.8 }}
          transition={{ type: "spring", damping: 14, stiffness: 320 }}
          className={`absolute z-30 left-1/2 -translate-x-1/2 ${compact ? "-top-11" : "-top-14"} pointer-events-none`}
        >
          {decodeEmote(bubble.code)?.kind === "chat" ? (
            <div className="relative paper text-ink border border-ink rounded-[10px] px-2.5 py-1.5 whitespace-nowrap font-display font-bold uppercase text-[13px] leading-none shadow-[2px_3px_0_var(--color-ink)]">
              {decodeEmote(bubble.code)!.text}
              <span className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 paper border-r border-b border-ink rotate-45" />
            </div>
          ) : (
            <div
              className={`relative paper border border-ink rounded-full ${compact ? "w-10 h-10 text-[22px]" : "w-12 h-12 text-[28px]"} flex items-center justify-center shadow-[2px_3px_0_var(--color-ink)]`}
            >
              {decodeEmote(bubble.code)?.text ?? "🃏"}
              <span className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 paper border-r border-b border-ink rotate-45" />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Seconds left on the shot clock, updated every animation frame. */
export function useShotClock(deadline: number, total: number, chainNow: () => number) {
  const [left, setLeft] = useState(total);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setLeft(Math.max(0, Math.min(total, deadline - chainNow())));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [deadline, total, chainNow]);
  return left;
}

/** Light brass while there is time, brass past half, vermilion in the last quarter (which is also said in words). */
export const clockColor = (frac: number) =>
  frac < 0.25 ? "var(--color-seal)" : frac < 0.5 ? "var(--color-brass)" : "var(--color-brass-light)";

/** Ring that drains around the badge, plus a seconds chip. */
function TurnRing({ deadline, total, chainNow }: { deadline: number; total: number; chainNow: () => number }) {
  const left = useShotClock(deadline, total, chainNow);
  const frac = total ? left / total : 0;
  const color = clockColor(frac);
  const urgent = frac < 0.25;
  return (
    <>
      <svg
        viewBox="0 0 100 100"
        className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden
        style={{ filter: `drop-shadow(0 0 6px ${color})` }}
      >
        <rect x="3" y="3" width="94" height="94" rx="10" fill="none" stroke="rgba(245,210,122,.22)" strokeWidth="5" pathLength={1} vectorEffect="non-scaling-stroke" />
        <rect
          x="3"
          y="3"
          width="94"
          height="94"
          rx="10"
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={`${frac} 1`}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className={`absolute -top-3 -right-3 z-20 min-w-[34px] h-[26px] px-1.5 rounded-full border-2 border-ink flex items-center justify-center t-num font-bold text-[13px] ${urgent ? "text-paper" : "text-ink"}`}
        style={{ background: color }}
        role="timer"
        aria-label={`${Math.ceil(left)} seconds left`}
      >
        {Math.ceil(left)}s
      </span>
    </>
  );
}

export function SeatBadge({ seat, table, name, isMe, isBot, cards, chainNow, compact, winning, style, tight }: SeatProps) {
  const onTurn = table.turn === seat.index && table.phase !== "showdown" && table.phase !== "handOver";
  const folded = seat.status === "folded";
  const busted = seat.status === "busted";
  const allIn = seat.status === "allIn";
  const won = table.phase === "handOver" && seat.lastWon > 0;
  const shown = cards && cards[0] !== 255;
  const handNo = table.handNumber;
  const dealt = handNo > 0 && table.phase !== "shuffling" && (seat.status === "active" || seat.status === "allIn" || seat.status === "folded");

  const cash = table.blindIncreaseHands === 0;
  const ribbon = busted
    ? cash
      ? "Out of chips"
      : `Out · ${seat.place}${["th", "st", "nd", "rd"][seat.place] ?? "th"}`
    : seat.shown && shown
      ? "Shown by choice"
      : seat.sittingOut
      ? "Away"
      : allIn
        ? "All-in"
        : folded
          ? "Folded"
          : cash && seat.status === "waiting" && table.phase !== "idle" && table.phase !== "handOver"
            ? "Next hand"
            : null;

  return (
    <div className={`relative flex flex-col items-center ${busted ? "opacity-45 grayscale" : ""}`}>
      <EmoteBubble seat={seat} compact={compact} />
      {/* Hole cards */}
      <div
        // A folded pair fades as one, so the lower card doesn't show through the upper.
        className={`flex relative z-0 transition-opacity duration-300 ${folded && !isMe && !seat.shown ? "opacity-40" : ""} ${
          isMe ? (tight ? "-space-x-3 mb-[-14px]" : "-space-x-4 mb-[-22px]") : shown ? "-space-x-3 mb-[-10px]" : "-space-x-6 mb-[-16px]"
        }`}
      >
        {dealt &&
          [0, 1].map((i) => (
            <div key={`${handNo}-${i}`} style={{ transform: `rotate(${i === 0 ? -6 : 6}deg)` }}>
              <PlayingCard
                card={shown ? cards![i] : null}
                size={isMe ? (compact ? (tight ? "sm" : "md") : "lg") : shown ? (compact ? "sm" : "md") : compact ? "xs" : "sm"}
                backSeed={`${table.address.toBase58()}-${handNo}-${seat.index}`}
                delay={i * 0.08 + seat.index * 0.05}
                highlight={!!shown && !!winning?.has(cards![i])}
              />
            </div>
          ))}
      </div>

      {/* Badge */}
      <motion.div
        layout
        className={`relative z-10 ${compact ? (isMe ? "w-[124px]" : "w-[104px]") : "w-[176px]"} paper text-ink border ${
          onTurn ? "border-brass-light" : "border-ink"
        } shadow-[0_10px_24px_-10px_rgb(var(--shade)/.7)]`}
        animate={won ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={{ duration: 0.6 }}
      >
        {onTurn && <TurnRing deadline={table.actionDeadline} total={table.turnTime} chainNow={chainNow} />}
        <div className={`flex items-center gap-2.5 ${compact ? "px-2 py-1.5" : "px-3 py-2"}`}>
          <div className="relative shrink-0">
            <Rosette
              seed={seat.player.toBase58()}
              variant="medallion"
              lines={7}
              className={`${compact ? "w-7 h-7" : "w-9 h-9"} ${isMe ? "text-seal" : isBot ? "text-navy" : "text-note"}`}
            />
            {table.dealer === seat.index && table.handNumber > 0 && (
              <span
                className="absolute -left-2 -top-2 w-[18px] h-[18px] rounded-full bg-paper border border-ink flex items-center justify-center font-display font-black text-[10px] shadow-[1px_1px_0_var(--color-ink)]"
                title="Dealer button"
              >
                D
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className={`truncate font-display font-extrabold uppercase leading-none ${compact ? "text-[14px]" : "text-[17px]"}`}>
                {name}
              </span>
              {isBot && !style && !compact && <span className="t-label !text-[12px] text-ink-faint">bot</span>}
            </div>
            {style && !compact && <div className="t-label !text-[12px] text-ink-faint leading-tight mt-0.5 whitespace-nowrap truncate">{style}</div>}
            <div className={`t-num font-semibold leading-none mt-1 ${compact ? "text-[12px]" : "text-[14px]"}`}>
              {/* Stacks are set when the game starts; until then show what each player will start with. */}
              {chips(table.status === "lobby" ? table.startingStack : seat.stack)}
            </div>
          </div>
        </div>
        <AnimatePresence>
          {ribbon && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`t-label !text-[12px] text-center py-0.5 ${
                seat.shown && shown && !busted ? "bg-brass-light text-ink" : allIn ? "bg-seal text-paper" : "bg-ink text-paper"
              }`}
            >
              {ribbon}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {isMe && shown && !won && (seat.status === "active" || seat.status === "allIn") && table.handNumber > 0 && (
            <motion.div
              key={currentHandName(cards!, table.community)}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`absolute whitespace-nowrap bg-felt-night text-brass-light border border-brass/50 px-2 py-1 t-label !text-[12px] z-20 ${
                // Phones: a strip under your badge, so it never meets the emote button.
                compact ? "left-0 right-0 top-full -mt-px text-center truncate !py-0.5" : "left-full ml-3 top-1/2 -translate-y-1/2"
              }`}
            >
              {currentHandName(cards!, table.community)}
            </motion.div>
          )}
          {won && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`absolute whitespace-nowrap bg-brass-light text-ink border border-ink px-2 py-1 t-label !text-[12px] z-20 ${
                isMe ? "left-full ml-3 top-1/2 -translate-y-1/2" : "left-1/2 -translate-x-1/2 -bottom-9"
              }`}
            >
              +{chips(seat.lastWon)}
              {seat.lastScore && !compact ? ` · ${describeFull(seat.lastScore)}` : ""}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export function EmptySeat({ onSit, canSit, compact }: { onSit?: () => void; canSit: boolean; compact?: boolean }) {
  return (
    <button
      onClick={() => onSit?.()}
      disabled={!canSit}
      className={`${compact ? "w-[128px] h-[52px]" : "w-[176px] h-[60px]"} border border-dashed border-paper/40 text-paper/70 hover:border-brass-light hover:text-brass-light disabled:hover:border-paper/40 disabled:hover:text-paper/70 disabled:cursor-default transition-colors flex items-center justify-center t-label !text-[12px]`}
    >
      {canSit ? "Take this seat" : "Open seat"}
    </button>
  );
}
