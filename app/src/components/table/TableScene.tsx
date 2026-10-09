"use client";

import { decodeEmote, inHand, type TableState } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { chips } from "@/lib/format";
import { bestFive } from "@/lib/poker";
import { Rosette } from "../brand/Rosette";
import { ChipPile } from "../cards/ChipPile";
import { sfx } from "@/lib/sounds";
import { PlayingCard } from "../cards/PlayingCard";
import { EmptySeat, SeatBadge } from "./Seat";

export interface SceneProps {
  table: TableState;
  mySeat: number | null;
  myHand: number[] | null;
  revealed: Record<number, number[]>;
  nameOf: (seat: number) => string;
  isBot: (seat: number) => boolean;
  /** A robot's playing style, if the seat is a robot. */
  styleOf?: (seat: number) => string | undefined;
  chainNow: () => number;
  onSit?: () => void;
  canSit: boolean;
}

/** Phones in a short browser window (address and tab bars showing). */
function useTight() {
  const [tight, setTight] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px) and (max-height: 720px)");
    const set = () => setTight(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return tight;
}

function useCompact() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const set = () => setCompact(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return compact;
}

/** Animated number that counts toward its value. */
function Counter({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 450);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3)));
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{chips(shown)}</>;
}

/**
 * Seat centres (x%, y%) on a portrait phone table, by player count, clockwise
 * from your own seat at the bottom. The strip from ~33% to ~56% stays clear for
 * the pot and the board.
 */
const PORTRAIT: Record<number, [number, number][]> = {
  2: [[50, 84], [50, 11]],
  3: [[50, 84], [20, 12], [80, 12]],
  4: [[50, 84], [16, 75], [50, 11], [84, 75]],
  5: [[50, 84], [16, 75], [21, 13], [79, 13], [84, 75]],
  6: [[50, 84], [16, 75], [16, 20], [50, 9], [84, 20], [84, 75]],
};

const PHASE_LABEL: Record<TableState["phase"], string> = {
  idle: "Waiting for the first deal",
  shuffling: "Shuffling inside the TEE…",
  preflop: "Pre-flop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
  showdown: "Showdown",
  handOver: "Hand complete",
};

export function TableScene({ table, mySeat, myHand, revealed, nameOf, isBot, styleOf, chainNow, onSit, canSit }: SceneProps) {
  const compact = useCompact();
  const tight = useTight();
  const n = table.maxPlayers;
  const anchor = mySeat ?? 0;
  // Ellipse radii (percent of the scene box) for badges and for bets.
  // On phones the badges are wide relative to the table: keep side seats on screen.
  const rx = compact ? 32 : 45;
  const ry = compact ? 44 : 41;

  const pos = (index: number, scale = 1) => {
    const slot = (index - anchor + n) % n;
    if (compact) {
      // Phones: seats in bands above and below a clear middle strip for the
      // pot and the board; each bet sits just inside its own seat.
      const [x, y] = (PORTRAIT[n] ?? PORTRAIT[6])[slot];
      if (scale >= 0.8) return { left: `${x}%`, top: `${y}%` };
      if (slot === 0) return { left: "16%", top: "91%" }; // your bet: bottom-left corner
      if (x === 50) return { left: "50%", top: `${y + 13}%` }; // top seat: just below the badge
      // Side seats: on the outer edge beside the board, never over it.
      return { left: `${x < 50 ? 10 : 90}%`, top: `${y < 50 ? y + 15 : y - 20}%` };
    }
    const angle = Math.PI / 2 + (slot * 2 * Math.PI) / n;
    return {
      left: `${50 + Math.cos(angle) * rx * scale}%`,
      top: `${50 + Math.sin(angle) * ry * scale}%`,
    };
  };

  const board = table.community;

  // At showdown, light up the five cards that won the biggest share.
  const winning = useMemo(() => {
    if (table.phase !== "handOver") return new Set<number>();
    const top = table.seats.filter((s) => s.lastWon > 0 && s.lastScore > 0).sort((a, b) => b.lastWon - a.lastWon)[0];
    if (!top) return new Set<number>();
    const hole = top.index === mySeat ? myHand : revealed[top.index];
    if (!hole) return new Set<number>();
    return new Set(bestFive([...hole, ...table.community]));
  }, [table.phase, table.seats, table.community, mySeat, myHand, revealed]);
  const visibleBoard = board.filter((c) => c !== 255).length;
  const middle = table.pot - table.seats.reduce((sum, x) => sum + x.streetBet, 0);

  // A bet keeps its identity until it is cleared into the pot, so chips only
  // sweep to the middle when a betting round really ends (not on every phase change).
  const bets = useRef<{ hand: number; amount: number[]; epoch: number[] }>({ hand: -1, amount: [], epoch: [] });
  const b = bets.current;
  if (b.hand !== table.handNumber) {
    b.hand = table.handNumber;
    b.amount = [];
    b.epoch = [];
  }
  table.seats.forEach((s, i) => {
    if ((b.amount[i] ?? 0) > 0 && s.streetBet === 0) b.epoch[i] = (b.epoch[i] ?? 0) + 1;
    b.amount[i] = s.streetBet;
  });

  return (
    <div
      className={`relative mx-auto ${compact ? "w-full h-full" : "aspect-[16/10]"}`}
      // Desktop: the largest 16:10 table that fits. Phones: the whole area, so
      // seats spread out instead of crowding a table shrunk by the browser bars.
      style={compact ? undefined : { width: "min(100cqw, calc(100cqh * 1.6))" }}
    >
      {/* Rail + felt */}
      <div
        className="absolute rounded-[50%] border-[10px] sm:border-[14px] border-[#3a2615]"
        style={{
          inset: compact ? "7% 3%" : "11% 8%",
          boxShadow:
            "0 0 0 2px #b48a3c, 0 0 0 5px #1b120a, 0 40px 80px -30px rgba(0,0,0,.9), inset 0 0 0 2px #b48a3c",
        }}
      >
        <div className="absolute inset-0 rounded-[50%] felt overflow-hidden">
          <div className="absolute inset-[6%] rounded-[50%] border border-mint/15" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Rosette seed={`felt-${table.address.toBase58()}`} variant="lace" lines={18} className="w-[62%] aspect-square text-mint/[0.09]" />
          </div>
          <svg viewBox="0 0 400 250" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
            <defs>
              <path id="felt-ring" d="M 60 125 a 140 92 0 1 1 280 0 a 140 92 0 1 1 -280 0" />
            </defs>
            <text fill="rgba(169,205,187,.22)" fontSize="6.2" fontFamily="var(--font-plex-mono)" letterSpacing="2.2">
              <textPath href="#felt-ring">
                TEEXAS · PRIVATE TABLE · DEALT INSIDE A TRUSTED EXECUTION ENVIRONMENT · SHUFFLED BY VRF · SETTLED ON SOLANA ·
              </textPath>
            </text>
          </svg>
        </div>
      </div>

      {/* Centre: pot, board, phase */}
      {/* Phones: the board sits in the middle band with the pot on one line under it. */}
      <div
        className={`absolute flex flex-col items-center pointer-events-none ${
          compact ? "inset-x-0 top-[34%]" : "inset-0 justify-center"
        }`}
      >
        <AnimatePresence>
          {table.pot > 0 && !compact && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="mb-3 flex items-end gap-3"
            >
              {middle > 0 && <ChipPile amount={middle} chip={compact ? 24 : 34} columns={4} />}
              <div className="flex items-center gap-2 bg-paper text-ink border border-ink px-3 py-1.5 shadow-[3px_3px_0_var(--color-ink)]">
                <span className="t-label !text-[10px] text-ink-faint">Pot</span>
                <span className="t-num font-semibold text-[15px]">
                  <Counter value={table.pot} />
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex gap-1.5 sm:gap-2.5">
          {board.map((c, i) => (
            <div key={i} className={compact ? "w-10 h-14" : "w-[62px] h-[87px]"}>
              {c === 255 && table.rabbit[i] !== 255 ? (
                // Rabbit hunt: what would have come, from the sealed deck.
                <div className="relative w-full h-full opacity-60 saturate-50">
                  <PlayingCard card={table.rabbit[i]} size={compact ? "ms" : "md"} delay={i * 0.1} />
                  <div className="absolute inset-0 rounded-[7%/5%] border-2 border-dashed border-brass-light pointer-events-none" />
                </div>
              ) : c !== 255 ? (
                <PlayingCard
                  card={c}
                  size={compact ? "ms" : "md"}
                  delay={(i < 3 && visibleBoard === 3 ? i : 0) * 0.12}
                  highlight={winning.has(c)}
                  dim={winning.size > 0 && !winning.has(c)}
                />
              ) : (
                <div className="w-full h-full rounded-[7%/5%] border border-dashed border-mint/25" />
              )}
            </div>
          ))}
        </div>
        {table.rabbit.some((c) => c !== 255) && (
          <div className="mt-1.5 t-label !text-[10px] text-brass-light">🐇 Rabbit hunt · what would have come</div>
        )}
        {compact && (
          <div className="mt-2 flex items-center gap-2 min-h-[26px]">
            {middle > 0 && <ChipPile amount={middle} chip={18} columns={4} maxHeight={6} />}
            {table.pot > 0 && (
              <span className="flex items-center gap-1.5 bg-paper text-ink border border-ink px-2 py-0.5">
                <span className="t-label !text-[9px] text-ink-faint">Pot</span>
                <span className="t-num font-semibold text-[13px]">
                  <Counter value={table.pot} />
                </span>
              </span>
            )}
            <span className="t-label !text-[10px] text-mint/70">{PHASE_LABEL[table.phase]}</span>
          </div>
        )}
        <div className={`mt-3 t-label !text-[10px] text-mint/70 items-center gap-2 ${compact ? "hidden" : "flex"}`}>
          {table.phase === "shuffling" && <span className="w-1.5 h-1.5 rounded-full bg-brass-light animate-pulse" />}
          {PHASE_LABEL[table.phase]}
          {table.handNumber > 0 && table.entropyStirs > 0 && table.phase !== "shuffling" && (
            <span className="hidden sm:inline text-mint/45">· entropy stirred {table.entropyStirs}×</span>
          )}
        </div>
      </div>

      {/* Street bets: chips slide out from the seat, then sweep into the pot when the round ends. */}
      <AnimatePresence>
        {table.seats.map((s) =>
          s.streetBet > 0 && s.index < n ? (
            <motion.div
              key={`bet-${s.index}-${table.handNumber}-${b.epoch[s.index] ?? 0}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none"
              initial={{ ...pos(s.index, 0.86), opacity: 0, scale: 0.8 }}
              animate={{ ...pos(s.index, 0.56), opacity: 1, scale: 1 }}
              exit={{ left: "50%", top: compact ? "55%" : "36%", opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.45, ease: [0.2, 0.9, 0.1, 1] }}
            >
              <motion.div key={s.streetBet} initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: 0.25 }}>
                <ChipPile amount={s.streetBet} chip={compact ? 20 : 28} columns={3} maxHeight={8} />
              </motion.div>
              <span className="t-num text-[11px] leading-none text-paper bg-felt-night/85 border border-brass/40 rounded-full px-2 py-0.5">
                {chips(s.streetBet)}
              </span>
            </motion.div>
          ) : null,
        )}
      </AnimatePresence>

      {/* Payout: the pot slides to each winner when the hand ends. */}
      <AnimatePresence>
        {table.phase === "handOver" &&
          table.seats.map((s) =>
            s.lastWon > 0 && s.index < n ? (
              <motion.div
                key={`win-${table.handNumber}-${s.index}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20"
                initial={{ left: "50%", top: compact ? "55%" : "38%", opacity: 1, scale: 1 }}
                animate={{ ...pos(s.index, 0.82), opacity: [1, 1, 0], scale: [1, 1, 0.8] }}
                transition={{ duration: 1.3, delay: 0.5, ease: [0.3, 0.8, 0.2, 1], opacity: { duration: 1.3, delay: 0.5, times: [0, 0.75, 1] } }}
                onAnimationStart={() => sfx.cascade()}
              >
                <ChipPile amount={s.lastWon} chip={compact ? 24 : 34} columns={4} />
              </motion.div>
            ) : null,
          )}
      </AnimatePresence>

      <Throws table={table} pos={pos} compact={compact} />

      {/* Seats */}
      {Array.from({ length: n }).map((_, i) => {
        const s = table.seats[i];
        const cards = i === mySeat ? myHand : revealed[i] ?? null;
        return (
          <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={pos(i)}>
            {s.status === "empty" ? (
              <EmptySeat onSit={onSit} canSit={canSit} compact={compact} />
            ) : (
              <SeatBadge
                seat={s}
                table={table}
                name={nameOf(i)}
                isMe={i === mySeat}
                isBot={isBot(i)}
                style={styleOf?.(i)}
                tight={tight}
                cards={cards}
                winning={winning}
                chainNow={chainNow}
                compact={compact}
              />
            )}
          </div>
        );
      })}

      {/* Showdown banner */}
      <AnimatePresence>
        {table.phase === "handOver" && table.seats.some((s) => s.lastWon > 0 && s.lastScore > 0) && (
          <motion.div
            className="absolute left-1/2 top-[66%] -translate-x-1/2 pointer-events-none"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div className="t-label !text-[10px] text-brass-light text-center">
              {table.seats.filter((s) => inHand(s)).length} hands shown at showdown · folded hands stay sealed
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Items thrown between seats: each one flies from the thrower to the target,
 * spinning, then splats on the target's badge.
 */
function Throws({
  table,
  pos,
  compact,
}: {
  table: TableState;
  pos: (index: number, scale?: number) => { left: string; top: string };
  compact: boolean;
}) {
  const [flights, setFlights] = useState<{ id: number; from: number; to: number; item: string }[]>([]);
  const seen = useRef<number[] | null>(null);
  useEffect(() => {
    const counts = table.seats.map((s) => s.emoteCount);
    const before = seen.current;
    seen.current = counts;
    if (!before) return;
    const fresh: { id: number; from: number; to: number; item: string }[] = [];
    table.seats.forEach((s, i) => {
      if (s.emoteCount === before[i]) return;
      const e = decodeEmote(s.emote);
      if (e?.kind === "throw" && table.seats[e.target]?.status !== "empty") {
        fresh.push({ id: Date.now() + i, from: i, to: e.target, item: e.text });
      }
    });
    if (!fresh.length) return;
    sfx.whoosh();
    setTimeout(() => sfx.splat(), 650);
    setFlights((f) => [...f, ...fresh]);
    const ids = fresh.map((f) => f.id);
    setTimeout(() => setFlights((f) => f.filter((x) => !ids.includes(x.id))), 2300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table.seq]);

  return (
    <>
      {flights.map((f) => {
        const a = pos(f.from);
        const b = pos(f.to);
        const size = compact ? 30 : 40;
        return (
          <div key={f.id} className="pointer-events-none">
            <motion.div
              className="absolute z-40 -translate-x-1/2 -translate-y-1/2"
              style={{ fontSize: size, lineHeight: 1 }}
              initial={{ left: a.left, top: a.top, rotate: 0, scale: 0.6, opacity: 1 }}
              animate={{ left: b.left, top: b.top, rotate: 540, scale: [0.6, 1.4, 1], opacity: [1, 1, 0] }}
              transition={{ duration: 0.7, ease: [0.3, 0.6, 0.4, 1], opacity: { duration: 0.75, times: [0, 0.9, 1] } }}
            >
              {f.item}
            </motion.div>
            <motion.div
              className="absolute z-40 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={{ left: b.left, top: b.top, fontSize: size * 1.6, lineHeight: 1 }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.5, 1.2], opacity: [0, 1, 1, 0] }}
              transition={{ delay: 0.65, duration: 1.5, times: [0, 0.2, 0.8, 1] }}
            >
              <span className="absolute w-[1.5em] h-[1.5em] rounded-full bg-seal/30 blur-[2px]" />
              <span className="relative">{f.item}</span>
            </motion.div>
          </div>
        );
      })}
    </>
  );
}
