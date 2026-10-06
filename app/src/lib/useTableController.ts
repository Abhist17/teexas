"use client";

import { BN } from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  type Connection,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  Actions,
  PROGRAM_ID,
  handPda,
  isAlive,
  isBetting,
  sendIxs,
  submitRaw,
  type PlayerAction,
  type Signer,
  type TableState,
} from "@teexas/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { HAND_RENT, SESSION_FUNDING } from "./config";
import { signAndSend } from "./send";
import { equity } from "./poker";
import { getOrCreateSessionKey, rememberTable, viewerKey } from "./storage";
import { teeFor, teeForKeypair } from "./tee";
import { useClient, type TableView } from "./useTable";

export interface Bot {
  name: string;
  keypair: Keypair;
}

export type ActivityKind = "info" | "tx" | "error";
export interface Activity {
  id: number;
  at: number;
  kind: ActivityKind;
  text: string;
  sig?: string;
  layer?: "base" | "er";
}

let activityId = 0;

/** Seconds of chain time, estimated from the table's own deadlines. */
export function useChainClock(table: TableState | null) {
  const offset = useRef(0);
  const lastSeq = useRef(-1);
  if (table && table.seq !== lastSeq.current && isBetting(table.phase)) {
    lastSeq.current = table.seq;
    // A fresh deadline was set at most a moment ago, so this is a lower bound.
    const candidate = table.actionDeadline - table.turnTime - Date.now() / 1000;
    if (candidate > offset.current || Math.abs(candidate - offset.current) > 30) offset.current = candidate;
  }
  return useCallback(() => Date.now() / 1000 + offset.current, []);
}

export function useTableController(
  tableId: string | null,
  view: TableView,
  opts: { session: Keypair | null; bots: Bot[]; onActivity?: (a: Activity) => void; walletSigner?: Signer | null },
) {
  const { connection: base } = useConnection();
  const wallet = useWallet();
  const client = useClient();
  const [busy, setBusy] = useState<string | null>(null);
  const chainNow = useChainClock(view.table);
  const log = useRef(opts.onActivity);
  log.current = opts.onActivity;

  const emit = useCallback((kind: ActivityKind, text: string, sig?: string, layer?: "base" | "er") => {
    log.current?.({ id: ++activityId, at: Date.now(), kind, text, sig, layer });
  }, []);

  const id = tableId ? new BN(tableId) : null;

  /** Send a base-layer transaction through the connected wallet (one popup). */
  const sendWithWallet = useCallback(
    async (ixs: TransactionInstruction[], label: string, needLamports = 0) => {
      const sig = await signAndSend(wallet, base, ixs, { needLamports });
      emit("tx", label, sig, "base");
      return sig;
    },
    [wallet, base, emit],
  );

  // ---- player actions --------------------------------------------------

  const join = useCallback(async () => {
    if (!id || !wallet.publicKey) throw new Error("Connect a wallet first");
    setBusy("join");
    try {
      const session = getOrCreateSessionKey(tableId!, wallet.publicKey);
      await sendWithWallet(
        [
          await client.joinTableIx(wallet.publicKey, id, session.publicKey),
          SystemProgram.transfer({
            fromPubkey: wallet.publicKey,
            toPubkey: session.publicKey,
            lamports: SESSION_FUNDING,
          }),
        ],
        "Took a seat · buy-in sent to the vault",
        (view.table?.buyIn ?? 0) + SESSION_FUNDING + HAND_RENT,
      );
      rememberTable(tableId!);
      return session;
    } finally {
      setBusy(null);
    }
  }, [id, tableId, wallet.publicKey, client, sendWithWallet, view.table?.buyIn]);

  const leave = useCallback(async () => {
    if (!id || !wallet.publicKey) return;
    setBusy("leave");
    try {
      await sendWithWallet([await client.leaveTableIx(wallet.publicKey, id)], "Left the table · buy-in refunded");
    } finally {
      setBusy(null);
    }
  }, [id, wallet.publicKey, client, sendWithWallet]);

  const act = useCallback(
    async (action: PlayerAction) => {
      const t = view.table;
      const signer = opts.session;
      if (!t || !id) return;
      const viaWallet = !signer && opts.walletSigner && wallet.publicKey && wallet.signTransaction;
      if (!signer && !viaWallet) return;
      setBusy("act");
      try {
        let sig: string;
        if (signer) {
          const conn = await teeForKeypair(signer);
          sig = await sendIxs(conn, [await client.actIx(signer.publicKey, id, action)], [signer]);
        } else {
          // No session key in this browser: the wallet signs each move.
          const conn = await teeFor(opts.walletSigner!);
          const tx = new Transaction().add(await client.actIx(wallet.publicKey!, id, action));
          tx.feePayer = wallet.publicKey!;
          const latest = await conn.getLatestBlockhash("confirmed");
          tx.recentBlockhash = latest.blockhash;
          const signed = await wallet.signTransaction!(tx);
          sig = await submitRaw(conn, signed.serialize(), latest, { skipPreflight: true });
        }
        emit("tx", `You: ${Object.keys(action)[0]}`, sig, "er");
      } catch (e) {
        emit("error", (e as Error).message.split("\n")[0]);
        throw e;
      } finally {
        setBusy(null);
      }
    },
    [view.table, opts.session, opts.walletSigner, wallet, id, client, emit],
  );

  const sitIn = useCallback(async () => {
    const signer = opts.session;
    if (!signer || !id) return;
    const conn = await teeForKeypair(signer);
    await sendIxs(conn, [await client.sitInIx(signer.publicKey, id)], [signer]);
  }, [opts.session, id, client]);

  /** Anyone with a wallet can settle a finished table that is back on Solana. */
  const settleWithWallet = useCallback(async () => {
    const t = view.table;
    if (!t || !wallet.publicKey) return;
    await sendWithWallet([await client.settleIx(wallet.publicKey, t)], "Prize pool settled on Solana");
  }, [view.table, wallet.publicKey, client, sendWithWallet]);

  /** Creator starts before the table is full (session key signs, no popup). */
  const startNow = useCallback(async () => {
    const t = view.table;
    const signer = opts.session;
    if (!t || !signer) return;
    setBusy("start");
    try {
      await startAndDelegate(base, client, t, signer, emit);
    } finally {
      setBusy(null);
    }
  }, [view.table, opts.session, base, client, emit]);

  // ---- croupier: keeps the game moving -------------------------------

  const actors = [opts.session, ...opts.bots.map((b) => b.keypair)].filter(Boolean) as Keypair[];
  const actorsKey = actors.map((a) => a.publicKey.toBase58()).join(",");
  const working = useRef(false);
  const released = useRef(new Set<string>());
  const closed = useRef(new Set<string>());
  const since = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  useEffect(() => {
    if (!id) return;
    const timer = setInterval(async () => {
      const t = view.table;
      if (!t || working.current) return;
      const seated = actors.filter((a) =>
        t.seats.some((s) => s.status !== "empty" && (s.sessionKey.equals(a.publicKey) || s.player.equals(a.publicKey))),
      );
      // Seated clients drive the game; spectators help too (rollup steps are
      // permissionless and free), after a longer grace period.
      const signer = seated[0] ?? viewerKey();
      const spectator = !seated[0];
      const mySeat = spectator
        ? null
        : t.seats.find((s) => s.sessionKey.equals(signer.publicKey) || s.player.equals(signer.publicKey))!;
      const rank = mySeat ? t.seats.filter((s) => isAlive(s) && s.index < mySeat.index).length : 8;
      const now = chainNow();
      // Legacy fixed-blind tables where everyone sits out would loop forever.
      const alive = t.seats.filter((s) => isAlive(s));
      if (t.blindIncreaseHands === 0 && alive.length > 0 && alive.every((s) => s.sittingOut)) return;

      let task: { key: string; label: string; run: () => Promise<unknown> } | null = null;
      if (view.layer === "base" && (t.status === "finished" || t.status === "settled") && !released.current.has(t.tableId.toString()) && (spectator || t.paid || t.status === "settled")) {
        // Return the wiped hands to Solana (free on the rollup; anyone can do it).
        task = {
          key: `release-${t.tableId}`,
          label: "",
          run: async () => {
            const players = t.seats.filter((s) => s.status !== "empty").map((s) => s.player);
            const infos = await base.getMultipleAccountsInfo(players.map((p) => handPda(t.tableId, p)));
            const delegated = players.filter((_, i) => infos[i] && !infos[i]!.owner.equals(PROGRAM_ID));
            if (delegated.length) {
              const conn = await teeForKeypair(signer);
              for (const ix of await client.releaseHandsIxs(signer.publicKey, t.tableId, delegated)) {
                emit("tx", "Wiped hands returned to Solana", await sendIxs(conn, [ix], [signer]), "er");
              }
            }
            released.current.add(t.tableId.toString());
          },
        };
      } else if (view.layer === "base" && !spectator) {
        if (t.status === "lobby" && t.seated === t.maxPlayers) {
          task = { key: `start-${t.seq}`, label: "Delegating the table to the TEE", run: () => startAndDelegate(base, client, t, signer, emit) };
        } else if (t.status === "finished" && !t.paid) {
          task = {
            key: `settle-${t.seq}`,
            label: "Paying the winners from the vault",
            run: async () => emit("tx", "Prize pool settled on Solana", await sendIxs(base, [await client.settleIx(signer.publicKey, t)], [signer]), "base"),
          };
        } else if (t.status === "settled" && !closed.current.has(t.tableId.toString())) {
          task = {
            key: `close-${t.tableId}`,
            label: "",
            run: async () => {
              const players = t.seats.filter((s) => s.status !== "empty").map((s) => s.player);
              const hands = await base.getMultipleAccountsInfo(players.map((p) => handPda(t.tableId, p)));
              if (hands.some((h) => h && !h.owner.equals(PROGRAM_ID))) return; // hands still coming home
              const sig = await sendIxs(base, [await client.closeTableIx(signer.publicKey, t)], [signer]);
              emit("tx", "Table closed · every lamport of rent refunded", sig, "base");
              closed.current.add(t.tableId.toString());
            },
          };
        } else if (t.status === "settled") {
          task = { key: `sweep-${t.tableId}`, label: "", run: () => sweep(base, actors, wallet.publicKey, emit) };
        }
      } else if (view.layer === "er") {
        const conn = () => teeForKeypair(signer);
        const er = async (label: string, ix: Promise<TransactionInstruction>) => {
          const sig = await sendIxs(await conn(), [await ix], [signer]);
          if (label) emit("tx", label, sig, "er");
        };
        if (t.status === "playing") {
          if ((t.phase === "idle" || t.phase === "handOver") && now >= t.nextHandAt) {
            task = {
              key: `deal-${t.handNumber}`,
              label: "",
              run: async () => {
                if (t.handNumber === 0) await delegateMissingHands(base, client, t, signer, emit);
                await er(`Hand #${t.handNumber + 1}: blinds posted, VRF shuffle requested`, client.startHandIx(signer.publicKey, t));
              },
            };
          } else if (t.phase === "shuffling" && now > t.actionDeadline + 1) {
            task = { key: `retry-${t.seq}`, label: "", run: () => er("VRF retry requested", client.retryShuffleIx(signer.publicKey, t)) };
          } else if (t.phase === "showdown") {
            task = { key: `showdown-${t.handNumber}`, label: "", run: () => er(`Hand #${t.handNumber}: showdown`, client.showdownIx(signer.publicKey, t)) };
          } else if (isBetting(t.phase) && now > t.actionDeadline + 1.5) {
            task = { key: `timeout-${t.seq}`, label: "", run: () => er("", client.timeoutIx(signer.publicKey, id)) };
          }
        } else if (t.status === "finished") {
          task = { key: `finish-${t.seq}`, label: "", run: () => er("Game over · committing back to Solana", client.finishGameIx(signer.publicKey, t)) };
        }
      }
      if (!task) return;
      if (since.current.key !== task.key) since.current = { key: task.key, at: Date.now() };
      if (Date.now() - since.current.at < rank * 900) return;
      working.current = true;
      try {
        await task.run();
      } catch {
        // Lost a race with another client, or the state moved on; retry next tick.
        since.current.at = Date.now() + 1500;
      } finally {
        working.current = false;
      }
    }, 450);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.table, view.layer, actorsKey, tableId]);

  // ---- practice bots -----------------------------------------------------

  const botHands = useRef<Record<string, { hand: number; cards: number[] }>>({});
  const thinking = useRef<string | null>(null);
  useEffect(() => {
    const t = view.table;
    if (!t || !id || view.layer !== "er" || !isBetting(t.phase) || t.turn === 255) return;
    const seat = t.seats[t.turn];
    const bot = opts.bots.find((b) => b.keypair.publicKey.equals(seat.player));
    const key = `${t.handNumber}-${t.seq}`;
    if (!bot || thinking.current === key) return;
    thinking.current = key;
    (async () => {
      try {
        const conn = await teeForKeypair(bot.keypair);
        const pk = bot.keypair.publicKey.toBase58();
        if (botHands.current[pk]?.hand !== t.handNumber) {
          const info = await conn.getAccountInfo(handPda(id, bot.keypair.publicKey));
          if (info) botHands.current[pk] = { hand: t.handNumber, cards: client.decodeHand(info.data).cards };
        }
        const cards = botHands.current[pk]?.cards;
        const action = cards ? decideBot(t, seat.index, cards, bot.name) : Actions.fold();
        // Think like a human while a human is still in; play fast once only robots remain.
        const humansAlive = t.seats.some(
          (s) => s.status !== "empty" && s.status !== "busted" && !opts.bots.some((b) => b.keypair.publicKey.equals(s.player)),
        );
        await new Promise((r) => setTimeout(r, humansAlive ? 700 + Math.random() * 1500 : 120));
        const sig = await sendIxs(conn, [await client.actIx(bot.keypair.publicKey, id, action)], [bot.keypair]);
        void sig;
      } catch {
        thinking.current = null;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.table?.seq, view.table?.turn, view.layer]);

  return { join, leave, act, sitIn, startNow, settleWithWallet, busy, chainNow };
}

/** start_game + delegate table, deck and every hand to the TEE validator. */
async function startAndDelegate(
  base: Connection,
  client: ReturnType<typeof useClient>,
  t: TableState,
  signer: Keypair,
  emit: (k: ActivityKind, text: string, sig?: string, layer?: "base" | "er") => void,
) {
  const [delTable, delDeck, ...delHands] = await client.delegateAllIxs(signer.publicKey, { ...t, status: "playing" });
  const sig = await sendIxs(base, [await client.startGameIx(signer.publicKey, t.tableId), delTable, delDeck], [signer]);
  emit("tx", "Seats locked · table and deck delegated to the TEE", sig, "base");
  for (let i = 0; i < delHands.length; i += 3) {
    const s = await sendIxs(base, delHands.slice(i, i + 3), [signer]);
    emit("tx", "Player hands delegated to the TEE", s, "base");
  }
}

/** Recover a start whose hand delegations never landed (e.g. a closed tab). */
async function delegateMissingHands(
  base: Connection,
  client: ReturnType<typeof useClient>,
  t: TableState,
  signer: Keypair,
  emit: (k: ActivityKind, text: string, sig?: string, layer?: "base" | "er") => void,
) {
  const seats = t.seats.filter((s) => s.status !== "empty");
  const infos = await base.getMultipleAccountsInfo(seats.map((s) => handPda(t.tableId, s.player)));
  const missing = seats.filter((_, i) => infos[i]?.owner.equals(client.program.programId));
  for (let i = 0; i < missing.length; i += 3) {
    const ixs = await Promise.all(
      missing.slice(i, i + 3).map((s) => client.delegateIx(signer.publicKey, t.tableId, { hand: { tableId: t.tableId, player: s.player } })),
    );
    emit("tx", "Recovered a missing hand delegation", await sendIxs(base, ixs, [signer]), "base");
  }
  if (missing.length) await new Promise((r) => setTimeout(r, 1500));
}

/** Return leftover session/bot lamports to the player's wallet after settlement. */
async function sweep(
  base: Connection,
  actors: Keypair[],
  to: import("@solana/web3.js").PublicKey | null,
  emit: (k: ActivityKind, text: string, sig?: string, layer?: "base" | "er") => void,
) {
  if (!to) return;
  let total = 0;
  let last: string | undefined;
  for (const kp of actors) {
    const bal = await base.getBalance(kp.publicKey);
    if (bal < 0.002 * LAMPORTS_PER_SOL) continue;
    last = await sendIxs(
      base,
      [SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: to, lamports: bal - 5000 })],
      [kp],
    );
    total += bal - 5000;
  }
  if (total) emit("tx", `Returned ${(total / LAMPORTS_PER_SOL).toFixed(4)} SOL of unused session funds to your wallet`, last, "base");
}

const PERSONALITY: Record<string, { tight: number; aggro: number; bluff: number }> = {
  Elektro: { tight: 0.05, aggro: 0.6, bluff: 0.06 },
  Sparko: { tight: -0.05, aggro: 0.8, bluff: 0.14 },
  Trylon: { tight: 0.12, aggro: 0.4, bluff: 0.03 },
  Perisphere: { tight: 0.0, aggro: 0.5, bluff: 0.08 },
  Futurama: { tight: -0.08, aggro: 0.7, bluff: 0.1 },
};

/** Simple equity-vs-pot-odds bot with a little personality. */
export function decideBot(t: TableState, seatIndex: number, cards: number[], name: string): PlayerAction {
  const p = PERSONALITY[name] ?? PERSONALITY.Perisphere;
  const seat = t.seats[seatIndex];
  const opponents = Math.max(1, t.seats.filter((s) => (s.status === "active" || s.status === "allIn") && s.index !== seatIndex).length);
  const eq = equity(cards, t.community, opponents, 350);
  const toCall = Math.max(0, t.currentBet - seat.streetBet);
  const pot = t.pot;
  const potOdds = toCall / Math.max(1, pot + toCall);
  const strong = eq > 0.62 + p.tight;
  const bluff = Math.random() < p.bluff;
  const raiseTo = (frac: number) => {
    const target = t.currentBet + Math.max(t.minRaise, Math.round((pot + toCall) * frac));
    return target >= seat.streetBet + seat.stack ? Actions.allIn() : Actions.raise(target);
  };
  if (toCall === 0) {
    if ((strong && Math.random() < p.aggro) || bluff) return raiseTo(0.5 + Math.random() * 0.4);
    return Actions.check();
  }
  if (eq > 0.75 + p.tight && Math.random() < p.aggro) return raiseTo(0.7);
  if (eq + 0.04 >= potOdds + p.tight * 0.5 || (bluff && toCall < seat.stack * 0.2)) {
    return toCall >= seat.stack ? Actions.allIn() : Actions.call();
  }
  return Actions.fold();
}
