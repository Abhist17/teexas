"use client";

import { Actions, dealableCount, isBetting, type PlayerAction, type TableState } from "@teexas/sdk";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { chips, ordinal } from "@/lib/format";
import { ignoreShortcut } from "@/lib/keys";
import { buzz, sfx } from "@/lib/sounds";
import { clockColor, useShotClock } from "./Seat";

export function ActionBar({
  table,
  mySeat,
  busy,
  onAct,
  onSitIn,
  waitingFor,
  canShow = false,
  onShow,
  autoShow = false,
  onAutoShow,
  chainNow,
  onLeave,
  leaving = false,
  onCancelLeave,
}: {
  table: TableState;
  mySeat: number;
  busy: boolean;
  onAct: (a: PlayerAction) => void;
  onSitIn: () => void;
  waitingFor: string | null;
  /** The hand is over and the player's cards are still private. */
  canShow?: boolean;
  onShow?: () => void;
  /** Show automatically when the hand ends (armed while folded). */
  autoShow?: boolean;
  onAutoShow?: (on: boolean) => void;
  chainNow: () => number;
  /** Cash tables: stand up with your chips (now, or after the hand you're in). */
  onLeave?: () => void;
  /** Leaving once this hand is over. */
  leaving?: boolean;
  onCancelLeave?: () => void;
}) {
  const me = table.seats[mySeat];
  const myTurn = table.turn === mySeat && isBetting(table.phase) && me.status === "active";
  const toCall = Math.max(0, table.currentBet - me.streetBet);
  const maxTo = me.streetBet + me.stack;
  const minTo = Math.min(maxTo, table.currentBet === 0 ? table.bigBlind : table.currentBet + table.minRaise);
  const canRaise = maxTo > table.currentBet;
  const [to, setTo] = useState(minTo);
  // Phones: what's typed in the amount box (committed when valid, fixed on blur).
  const [draft, setDraft] = useState<string | null>(null);

  // A new turn or street resets the amount; reactions and throws don't.
  useEffect(() => setTo(minTo), [minTo, maxTo, myTurn, table.phase, table.handNumber]);
  const clampTo = (v: number) => Math.min(maxTo, Math.max(minTo, Math.round(v)));
  const step = Math.max(1, table.bigBlind);
  const nudge = (d: number) => setTo((v) => clampTo(v + d * step));

  const presets = useMemo(() => {
    const potAfterCall = table.pot + toCall;
    const at = (frac: number) => Math.min(maxTo, Math.max(minTo, Math.round(table.currentBet + potAfterCall * frac)));
    return [
      { label: "Min", v: minTo },
      { label: "½ Pot", v: at(0.5) },
      { label: "¾ Pot", v: at(0.75) },
      { label: "Pot", v: at(1) },
      { label: "All-in", v: maxTo },
    ];
  }, [table.pot, table.currentBet, toCall, minTo, maxTo]);

  // Phones: big taps instead of a slider. Multiples of the minimum raise,
  // rounded to the big blind, then pot and all-in.
  const phonePresets = useMemo(() => {
    const times = (m: number) => Math.min(maxTo, Math.max(minTo, Math.round((minTo * m) / step) * step));
    const all = [
      { label: "Min", v: minTo },
      { label: "1.25×", v: times(1.25) },
      { label: "1.5×", v: times(1.5) },
      { label: "2×", v: times(2) },
      { label: "3×", v: times(3) },
      { label: "Pot", v: presets.find((p) => p.label === "Pot")!.v },
      { label: "All-in", v: maxTo },
    ];
    return all.filter((p, i) => all.findIndex((q) => q.v === p.v) === i);
  }, [minTo, maxTo, step, presets]);

  useEffect(() => {
    if (!canShow || !onShow) return;
    const onKey = (e: KeyboardEvent) => {
      if (ignoreShortcut(e)) return;
      if (e.key.toLowerCase() === "s") onShow();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canShow, onShow]);

  useEffect(() => {
    if (!myTurn) return;
    const onKey = (e: KeyboardEvent) => {
      if (ignoreShortcut(e)) return;
      const k = e.key.toLowerCase();
      if (k === "f") onAct(Actions.fold());
      else if (k === "c") onAct(toCall ? Actions.call() : Actions.check());
      else if (k === "r" && canRaise) onAct(to >= maxTo ? Actions.allIn() : Actions.raise(to));
      // A only selects all-in; R confirms, so a stray key never shoves.
      else if (k === "a") (canRaise ? setTo(maxTo) : onAct(Actions.call()));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [myTurn, toCall, to, maxTo, canRaise, onAct]);

  const inHand = me.status === "active" || me.status === "allIn" || me.status === "folded";
  const handRunning = table.phase !== "idle" && table.phase !== "handOver";
  const leaveButton = onLeave ? (
    leaving ? (
      <button onClick={onCancelLeave} className="shrink-0 whitespace-nowrap t-label !text-[12px] border border-brass-light text-brass-light px-2.5 py-1.5">
        Leaving after this hand · stay
      </button>
    ) : (
      <button onClick={onLeave} className="shrink-0 whitespace-nowrap t-label !text-[12px] border border-paper/40 text-paper/80 hover:border-paper hover:text-paper px-2.5 py-1.5">
        {inHand && handRunning ? "Leave after this hand" : "Leave table"}
      </button>
    )
  ) : null;

  if (me.sittingOut) {
    return (
      <Shell>
        <p className="text-[16px] sm:text-[18px] text-paper/85 leading-snug">
          <span className="font-semibold text-brass-light">You&apos;re marked away.</span> Your clock ran out, so the table checks
          or folds for you and nobody waits.{onLeave ? " Away seats are freed after a minute, with your chips paid back." : " Come back in whenever you're ready."}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <button className="btn btn-seal" onClick={onSitIn}>
            I&apos;m back
          </button>
          {leaveButton}
        </div>
      </Shell>
    );
  }

  if (!myTurn && canShow && onShow) {
    return (
      <Shell>
        <div className="flex items-center gap-3 text-paper/75">
          <span className="t-label !text-[12px]">
            {me.lastWon > 0 ? "They folded. Your cards are still sealed." : "Hand over. Your cards are still sealed."}
          </span>
        </div>
        <button className="btn btn-paper !py-2.5 !text-[14px]" onClick={onShow}>
          Show my cards <kbd className="t-label !text-[12px] opacity-50">S</kbd>
        </button>
      </Shell>
    );
  }

  if (me.status === "busted" && onLeave) {
    return (
      <Shell>
        <span className="t-label !text-[12px] text-paper/70">Out of chips · buy back in or leave</span>
        {leaveButton}
      </Shell>
    );
  }

  if (me.status === "busted") {
    return (
      <Shell>
        <span className="t-label !text-[12px] text-paper/70">
          Out in {ordinal(me.place)} · your result is saved when the game ends
        </span>
        <Link href="/lobby" className="btn btn-paper !text-[13px] !py-2 !px-4">
          Leave table
        </Link>
      </Shell>
    );
  }

  if (!myTurn) {
    const live = me.status === "active" || me.status === "allIn";
    return (
      <Shell>
        <div className="flex items-center gap-3 text-paper/70">
          <span className="w-2 h-2 rounded-full bg-brass-light animate-pulse" />
          <span className="t-label !text-[12px]">
            {me.status === "folded"
                ? "Folded · your cards stay sealed"
                : me.status === "allIn"
                  ? "You're all-in · running it out"
                  : waitingFor
                    ? `Waiting for ${waitingFor}…`
                    : table.phase === "shuffling"
                      ? "VRF shuffle in progress"
                      : onLeave && !handRunning && dealableCount(table) < 2
                        ? "Waiting for another player to sit down"
                        : live
                          ? "Waiting…"
                          : me.status === "waiting" && handRunning
                            ? "You're dealt in from the next hand"
                            : "Next hand starting shortly"}
          </span>
        </div>
        {me.status === "folded" && isBetting(table.phase) && onAutoShow ? (
          <button
            onClick={() => onAutoShow(!autoShow)}
            aria-pressed={autoShow}
            className={`whitespace-nowrap t-label !text-[12px] border px-2.5 py-1.5 transition-colors ${
              autoShow ? "border-brass-light text-brass-light" : "border-paper/30 text-paper/60 hover:border-paper"
            }`}
          >
            Show them when the hand ends · {autoShow ? "on" : "off"}
          </button>
        ) : (
          <span className={`t-label !text-[12px] text-paper/65 hidden ${onLeave ? "xl:block" : "sm:block"}`}>Keys · F fold · C check/call · R raise · A all-in, then R · 1–8 react</span>
        )}
        {leaveButton}
      </Shell>
    );
  }

  const raiseLabel = to >= maxTo ? "All-in" : table.currentBet === 0 ? "Bet" : "Raise to";
  return (
    <Shell active clock={{ deadline: table.actionDeadline, total: table.turnTime, chainNow }}>
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3 w-full min-w-0">
        <div className="flex gap-2 sm:gap-3 shrink-0">
          <button
            disabled={busy}
            onClick={() => onAct(Actions.fold())}
            className="btn btn-ghost text-paper !border-paper/60 hover:!border-seal-light hover:text-seal-light flex-1 max-sm:!py-3 max-sm:!px-2"
          >
            Fold <kbd className="hidden sm:inline t-label !text-[12px] opacity-50">F</kbd>
          </button>
          <button
            disabled={busy}
            onClick={() => onAct(toCall ? (toCall >= me.stack ? Actions.allIn() : Actions.call()) : Actions.check())}
            className="btn btn-paper flex-1 sm:min-w-[150px] max-sm:!py-3 max-sm:!px-2"
          >
            {toCall ? `Call ${chips(Math.min(toCall, me.stack))}` : "Check"} <kbd className="hidden sm:inline t-label !text-[12px] opacity-50">C</kbd>
          </button>
          {/* Phones: the raise button joins the first row so the bar stays short. */}
          {canRaise && (
            <button
              disabled={busy}
              onClick={() => onAct(to >= maxTo ? Actions.allIn() : Actions.raise(to))}
              className="sm:hidden btn btn-seal flex-1 !py-3 !px-2"
            >
              {to >= maxTo ? "All-in" : <>{table.currentBet === 0 ? "Bet" : "Raise"} <span className="t-num">{chips(to)}</span></>}
            </button>
          )}
        </div>
        {canRaise && (
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
            {/* Phones: − amount + and big presets; sliders are too twitchy on a touch screen. */}
            <div className="sm:hidden flex items-stretch gap-2 min-w-0">
              <div className="flex shrink-0 border border-paper/40">
                <button onClick={() => nudge(-1)} disabled={to <= minTo} className="w-10 text-[22px] leading-none text-paper disabled:opacity-30" aria-label="Lower the amount">
                  −
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft ?? String(to)}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value !== "" && Number.isFinite(n) && n >= minTo && n <= maxTo) setTo(Math.round(n));
                  }}
                  onBlur={() => {
                    setTo((v) => clampTo(Number(draft) || v));
                    setDraft(null);
                  }}
                  onFocus={(e) => {
                    setDraft(String(to));
                    e.target.select();
                  }}
                  className="w-[78px] bg-transparent text-center t-num text-[16px] text-paper border-x border-paper/25 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  aria-label="Raise amount"
                />
                <button onClick={() => nudge(1)} disabled={to >= maxTo} className="w-10 text-[22px] leading-none text-paper disabled:opacity-30" aria-label="Raise the amount">
                  +
                </button>
              </div>
              <div className="flex-1 w-0 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                {phonePresets.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => setTo(p.v)}
                    className={`shrink-0 t-label !text-[12px] px-3 border transition-colors whitespace-nowrap ${
                      to === p.v ? "border-brass-light text-brass-light bg-brass-light/10" : "border-paper/30 text-paper/80"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="hidden sm:block flex-1 min-w-0">
              <div className="flex gap-1.5 shrink-0 sm:flex-wrap overflow-x-auto">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => setTo(p.v)}
                    className={`t-label !text-[12px] px-2 py-1 border transition-colors whitespace-nowrap ${
                      to === p.v ? "border-brass-light text-brass-light" : "border-paper/30 text-paper/70 hover:border-paper"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {maxTo > minTo && (
                <input
                  type="range"
                  min={minTo}
                  max={maxTo}
                  step={1}
                  value={to}
                  onChange={(e) => setTo(Number(e.target.value))}
                  className="w-full min-w-0 mt-2 accent-[var(--color-seal)]"
                  aria-label="Raise amount"
                />
              )}
            </div>
            <button
              disabled={busy}
              onClick={() => onAct(to >= maxTo ? Actions.allIn() : Actions.raise(to))}
              className="hidden sm:inline-flex btn btn-seal min-w-[190px]"
            >
              {raiseLabel} {to < maxTo && <span className="t-num">{chips(to)}</span>}
              <kbd className="t-label !text-[12px] opacity-60">R</kbd>
            </button>
          </div>
        )}
      </div>
    </Shell>
  );
}

/** Draining bar across the top of the action bar, with ticks in the last five seconds. */
function ClockBar({ deadline, total, chainNow }: { deadline: number; total: number; chainNow: () => number }) {
  const left = useShotClock(deadline, total, chainNow);
  const frac = total ? left / total : 0;
  const secs = Math.ceil(left);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (secs <= 5 && secs > 0 && lastTick.current !== secs) {
      lastTick.current = secs;
      sfx.tick();
      if (secs <= 3) buzz(25);
    }
  }, [secs]);
  const color = clockColor(frac);
  const urgent = frac < 0.25;
  return (
    <>
      <div className="absolute left-0 right-0 -top-[2px] h-[5px] bg-paper/10" aria-hidden>
        <div className="h-full origin-left" style={{ transform: `scaleX(${frac})`, background: color }} />
      </div>
      <motion.span
        className={`absolute -top-[15px] left-6 ${urgent ? "text-paper" : "text-ink"} t-label !text-[12px] px-2 py-0.5 flex items-center gap-2 border border-ink`}
        style={{ background: color }}
        initial={{ y: 6, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        role="timer"
      >
        {urgent ? "Your move, time is almost up" : "Your move"} <span className="t-num font-bold">{secs}s</span>
      </motion.span>
    </>
  );
}

function Shell({
  children,
  active,
  clock,
}: {
  children: React.ReactNode;
  active?: boolean;
  clock?: { deadline: number; total: number; chainNow: () => number };
}) {
  return (
    <motion.div
      layout
      className={`relative border-t-2 ${active ? "border-brass-light bg-felt-deep" : "border-paper/15 bg-felt-night/90"} backdrop-blur px-3 sm:px-6 py-3 sm:py-3.5 flex max-sm:flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-[64px] sm:min-h-[76px]`}
    >
      {active && clock && <ClockBar {...clock} />}
      {children}
    </motion.div>
  );
}
