"use client";

import { decodeEmote, isBetting, type TableState } from "@teexas/sdk";
import { useEffect, useRef, useState } from "react";
import { cardLabel } from "@/components/cards/PlayingCard";
import { describeFull } from "./poker";
import { sfx } from "./sounds";

export interface LedgerEntry {
  id: number;
  at: number;
  hand: number;
  kind: "action" | "street" | "result" | "system";
  text: string;
  seat?: number;
}

const YOU_VERB: Record<string, string> = {
  fold: "fold",
  check: "check",
  call: "call",
  bet: "bet",
  raise: "raise to",
  allIn: "are all-in",
  smallBlind: "post the small blind",
  bigBlind: "post the big blind",
  timeout: "ran out of time",
};

const VERB: Record<string, string> = {
  fold: "folds",
  check: "checks",
  call: "calls",
  bet: "bets",
  raise: "raises to",
  allIn: "is all-in",
  smallBlind: "posts small blind",
  bigBlind: "posts big blind",
  timeout: "ran out of time",
};

let nextId = 0;

/** Builds a running hand history from successive table states. */
export function useLedger(table: TableState | null, nameOf: (seat: number) => string, sounds = true) {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const prev = useRef<TableState | null>(null);

  useEffect(() => {
    const t = table;
    const p = prev.current;
    prev.current = t;
    if (!t || !p || t.address.toBase58() !== p.address.toBase58()) return;
    // Jumping several hands (e.g. a stale snapshot replaced by the live rollup state) is a resync, not play.
    if (t.handNumber > p.handNumber + 1 || t.seq < p.seq) return;
    if (t.seq === p.seq && t.status === p.status && t.phase === p.phase) return;
    const add: LedgerEntry[] = [];
    const push = (kind: LedgerEntry["kind"], text: string, seat?: number) =>
      add.push({ id: ++nextId, at: Date.now(), hand: t.handNumber, kind, text, seat });

    if (t.handNumber !== p.handNumber && t.handNumber > 0) {
      push("system", `Hand #${t.handNumber} · blinds ${t.smallBlind}/${t.bigBlind}`);
    }
    const la = t.lastAction;
    const pa = p.lastAction;
    // A new action always changes (seat, kind, amount) or starts a new hand; a
    // phase change alone (deal, showdown) re-broadcasts the previous action.
    const changed =
      t.seq !== p.seq &&
      (la.seat !== pa.seat || la.kind !== pa.kind || la.amount !== pa.amount || t.handNumber !== p.handNumber);
    if (changed && la.kind !== "none" && la.seat !== 255) {
      const seat = t.seats[la.seat];
      const amount =
        la.kind === "raise" || la.kind === "bet" || la.kind === "allIn" ? seat.streetBet || la.amount : la.amount;
      const name = nameOf(la.seat);
      const verb = (name === "You" ? YOU_VERB : VERB)[la.kind] ?? la.kind;
      const tail = la.kind === "fold" || la.kind === "check" || la.kind === "timeout" ? "" : ` ${amount}`;
      push("action", `${name} ${verb}${tail}`, la.seat);
      if (sounds) {
        if (la.kind === "fold") sfx.fold();
        else if (la.kind === "check") sfx.check();
        else sfx.chip();
      }
    }
    if (t.phase !== p.phase) {
      const board = t.community.filter((c) => c !== 255);
      if (t.phase === "preflop" && sounds) sfx.deal();
      if (t.phase === "flop") push("street", `Flop · ${board.slice(0, 3).map(cardLabel).join(" ")}`);
      if (t.phase === "turn") push("street", `Turn · ${cardLabel(board[3])}`);
      if (t.phase === "river") push("street", `River · ${cardLabel(board[4])}`);
      if (t.phase === "showdown" && isBetting(p.phase) && board.length === 5 && p.community.filter((c) => c !== 255).length < 5) {
        push("street", `Board runs out · ${board.map(cardLabel).join(" ")}`);
      }
      if (t.phase === "handOver") {
        const winners = t.seats.filter((s) => s.lastWon > 0);
        const best = Math.max(0, ...winners.map((s) => s.lastScore));
        const tied = winners.filter((s) => s.lastScore === best && best > 0);
        if (tied.length > 1) {
          // Equal best hands share the pot.
          const names = tied.map((s) => nameOf(s.index)).join(" and ");
          push("result", `${names} split the pot with ${describeFull(best)}`, tied[0].index);
        }
        for (const s of winners) {
          if (tied.length > 1 && tied.includes(s)) continue;
          const how = s.lastScore ? ` with ${describeFull(s.lastScore)}` : "";
          const who = nameOf(s.index);
          push("result", `${who} ${who === "You" ? "win" : "wins"} ${s.lastWon}${how}`, s.index);
        }
        for (const s of t.seats) {
          if (s.status === "busted" && p.seats[s.index].status !== "busted") {
            const who = nameOf(s.index);
            push("result", `${who} ${who === "You" ? "are" : "is"} out in ${s.place}${["th", "st", "nd", "rd"][s.place] ?? "th"} place`, s.index);
          }
        }
      }
    }
    for (const s of t.seats) {
      const before = p.seats[s.index];
      if (s.status === "empty" || before.status === "empty") continue;
      const who = nameOf(s.index);
      if (s.shown && !before.shown && t.handNumber === p.handNumber) {
        push("result", `${who} ${who === "You" ? "show" : "shows"} ${who === "You" ? "your" : "their"} cards by choice`, s.index);
      }
      if (s.emoteCount !== before.emoteCount) {
        const e = decodeEmote(s.emote);
        if (e?.kind === "chat") push("action", `${who}: “${e.text}”`, s.index);
        else if (e?.kind === "throw") push("action", `${who} ${who === "You" ? "throw" : "throws"} ${e.text} at ${nameOf(e.target)}`, s.index);
        else if (e) push("action", `${who} ${e.text}`, s.index);
      }
      if (s.sittingOut && !before.sittingOut) {
        push("system", `${who} ${who === "You" ? "are" : "is"} away · ${who === "You" ? "your" : "their"} turns now check or fold automatically`, s.index);
      }
      if (!s.sittingOut && before.sittingOut && s.status !== "busted") {
        push("system", `${who} ${who === "You" ? "are" : "is"} back`, s.index);
      }
    }
    if (t.rabbit.some((c) => c !== 255) && p.rabbit.every((c) => c === 255) && t.handNumber === p.handNumber) {
      push("street", `Rabbit hunt · ${t.rabbit.filter((c) => c !== 255).map(cardLabel).join(" ")}`);
    }
    if (t.status !== p.status) {
      if (t.status === "playing") push("system", "Table delegated to the private rollup · cards will be dealt inside the TEE");
      if (t.status === "finished") push("system", "Tournament over · returning the table to Solana");
      if (t.status === "settled") push("system", "Prize pool paid out from the vault");
    }
    if (add.length) setEntries((e) => [...e, ...add].slice(-200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table?.seq, table?.phase, table?.status, table?.handNumber]);

  return entries;
}
