"use client";

import { BN } from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  type Connection,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  Actions,
  PROGRAM_ID,
  dealableCount,
  handPda,
  isAlive,
  isBetting,
  freerollStartsAt,
  isCash,
  isFreeroll,
  tablePda,
  sendIxs,
  chatCode,
  programError,
  submitRaw,
  throwCode,
  uniqueTxIx,
  type PlayerAction,
  type Signer,
  type TableState,
} from "@teexas/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { FREEROLL_TIME, HAND_RENT, SESSION_FUNDING, STATS_RENT, TICKET_RENT } from "./config";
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

/** How a move reads in the activity feed. */
const MOVE_WORDS: Record<string, string> = { fold: "fold", check: "check", call: "call", raise: "raise", allIn: "all-in" };
export interface Activity {
  id: number;
  at: number;
  kind: ActivityKind;
  text: string;
  sig?: string;
  layer?: "base" | "er";
}

let activityId = 0;

/** Where a cash-table buy-in or exit stands, for the UI. */
export type CashStep = "idle" | "moving" | "seating" | "leaving" | "collecting";
/** What the player took home from a cash table. */
export interface CashedOut {
  chips: number;
  lamports: number;
  sig?: string;
}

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
          await client.registerPlayerIx(wallet.publicKey),
          await client.joinTableIx(wallet.publicKey, id, session.publicKey),
          SystemProgram.transfer({
            fromPubkey: wallet.publicKey,
            toPubkey: session.publicKey,
            lamports: SESSION_FUNDING,
          }),
        ],
        "Took a seat · buy-in sent to the vault",
        (view.table?.buyIn ?? 0) + SESSION_FUNDING + HAND_RENT + STATS_RENT,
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

  /** Send a rollup instruction as this player: session key, or the wallet when seated elsewhere. */
  const sendAsMe = useCallback(
    async (build: (signer: import("@solana/web3.js").PublicKey) => Promise<TransactionInstruction>) => {
      const signer = opts.session;
      if (signer) {
        const conn = await teeForKeypair(signer);
        return sendIxs(conn, [await build(signer.publicKey)], [signer]);
      }
      if (!opts.walletSigner || !wallet.publicKey || !wallet.signTransaction) throw new Error("No key for this seat here");
      // No session key in this browser: the wallet signs each move.
      const conn = await teeFor(opts.walletSigner);
      const tx = new Transaction().add(uniqueTxIx(), await build(wallet.publicKey));
      tx.feePayer = wallet.publicKey;
      const latest = await conn.getLatestBlockhash("confirmed");
      tx.recentBlockhash = latest.blockhash;
      const signed = await wallet.signTransaction(tx);
      return submitRaw(conn, signed.serialize(), latest, { skipPreflight: true });
    },
    [opts.session, opts.walletSigner, wallet],
  );

  // One move per table state: a double click or a held key can't send a second
  // move before the table has caught up with the first.
  const acting = useRef(false);
  const actedAt = useRef<number | null>(null);
  const act = useCallback(
    async (action: PlayerAction) => {
      const t = view.table;
      if (!t || !id || acting.current || actedAt.current === t.seq) return;
      acting.current = true;
      setBusy("act");
      try {
        const sig = await sendAsMe((pk) => client.actIx(pk, id, action));
        actedAt.current = t.seq;
        emit("tx", `You: ${MOVE_WORDS[Object.keys(action)[0]] ?? Object.keys(action)[0]}`, sig, "er");
      } catch (e) {
        const known = programError(e);
        // The hand moved on (a timeout, the last caller): nothing to report.
        const stale = known && ["NotYourTurn", "Unauthorized", "NotBetting", "CannotAct"].includes(known.name);
        if (!stale) emit("error", known ? `Move refused: ${known.msg}` : "Move didn't go through. Try again.");
        throw e;
      } finally {
        acting.current = false;
        setBusy(null);
      }
    },
    [view.table, id, client, emit, sendAsMe],
  );

  /** Flip your own hand public once the hand is over. */
  const show = useCallback(async () => {
    if (!id || !wallet.publicKey) return;
    const me = wallet.publicKey;
    const sig = await sendAsMe((pk) => client.showHandIx(pk, id, me));
    emit("tx", "You showed your cards · your hand's permission is now public", sig, "er");
  }, [id, wallet.publicKey, client, emit, sendAsMe]);

  const emote = useCallback(
    async (code: number) => {
      if (!id) return;
      await sendAsMe((pk) => client.emoteIx(pk, id, code));
    },
    [id, client, sendAsMe],
  );

  const sitIn = useCallback(async () => {
    const signer = opts.session;
    if (!signer || !id) return;
    const conn = await teeForKeypair(signer);
    await sendIxs(conn, [await client.sitInIx(signer.publicKey, id)], [signer]);
  }, [opts.session, id, client]);

  // ---- cash tables ----------------------------------------------------

  const cash = !!view.table && isCash(view.table);
  const [cashStep, setCashStep] = useState<CashStep>("idle");
  const [cashedOut, setCashedOut] = useState<CashedOut | null>(null);
  /** The seat the player picked when buying in (taken if still free). */
  const wantSeat = useRef(255);
  /** Leave as soon as the current hand is over. */
  const [leaveAfterHand, setLeaveAfterHand] = useState(false);
  const leaving = useRef(false);

  /** Buy chips (one wallet signature); the driver below delegates and seats them. */
  const buyIn = useCallback(
    async (chipCount: number, seat: number) => {
      const t = view.table;
      if (!id || !t || !wallet.publicKey) throw new Error("Connect a wallet first");
      setBusy("buyin");
      try {
        const session = getOrCreateSessionKey(tableId!, wallet.publicKey);
        const cost = chipCount * t.buyIn;
        const topUp = Math.max(0, SESSION_FUNDING - (await base.getBalance(session.publicKey).catch(() => 0)));
        await sendWithWallet(
          [
            await client.registerPlayerIx(wallet.publicKey),
            await client.buyInIx(wallet.publicKey, id, chipCount, session.publicKey),
            ...(topUp ? [SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: session.publicKey, lamports: topUp })] : []),
          ],
          cost ? `Bought ${chipCount.toLocaleString("en-US")} chips · ${(cost / LAMPORTS_PER_SOL).toFixed(4)} SOL into the vault` : `Took ${chipCount.toLocaleString("en-US")} free chips`,
          cost + topUp + HAND_RENT + TICKET_RENT + STATS_RENT,
        );
        wantSeat.current = seat;
        leaving.current = false;
        setCashedOut(null);
        setCashStep("moving");
        rememberTable(tableId!);
        return session;
      } finally {
        setBusy(null);
      }
    },
    [id, tableId, view.table, wallet.publicKey, base, client, sendWithWallet],
  );

  /** Stand up with your chips (now, or once the hand you're in is over). */
  const leaveCash = useCallback(async () => {
    const t = view.table;
    if (!id || !t || !wallet.publicKey) return;
    const me = t.seats.find((s) => s.status !== "empty" && s.player.equals(wallet.publicKey!));
    const between = t.phase === "idle" || t.phase === "handOver";
    if (me && !between && !(me.status === "waiting" || me.status === "busted")) {
      // In this hand: fold if it's our turn, and go when it ends.
      setLeaveAfterHand(true);
      if (t.turn === me.index && isBetting(t.phase)) await act(Actions.fold()).catch(() => {});
      return;
    }
    leaving.current = true;
    setLeaveAfterHand(false);
    setCashStep("leaving");
    try {
      const player = wallet.publicKey;
      const ticket = me ? null : await client.fetchTicket(base, id, player);
      if (ticket && ticket.owner.equals(PROGRAM_ID) && !ticket.done) {
        // Bought in but never delegated: cancel for a full refund (on Solana).
        const sig = opts.session
          ? await sendIxs(base, [await client.cashOutIx(opts.session.publicKey, id, player)], [opts.session])
          : await signAndSend(wallet, base, [await client.cashOutIx(player, id, player)]);
        emit("tx", "Buy-in cancelled · refunded to your wallet", sig, "base");
        setCashStep("idle");
        return;
      }
      const sig = await sendAsMe((pk) => client.standUpIx(pk, id, player));
      emit("tx", "Stood up · your chips are heading back to Solana", sig, "er");
    } catch (e) {
      leaving.current = false;
      setCashStep("idle");
      throw e;
    }
  }, [id, view.table, wallet, opts.session, client, base, emit, sendAsMe, act]);

  // "Leave after this hand": go the moment it ends.
  useEffect(() => {
    const t = view.table;
    if (!leaveAfterHand || !t || (t.phase !== "handOver" && t.phase !== "idle")) return;
    leaveCash().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaveAfterHand, view.table?.phase]);

  // The buy-in driver: move a fresh ticket into the TEE, take the seat, and
  // collect the chips once a ticket comes back to Solana. Every step is
  // signed by the session key, so there are no more wallet popups.
  const tableRef = useRef(view.table);
  tableRef.current = view.table;
  const layerRef = useRef(view.layer);
  layerRef.current = view.layer;
  const cashWorking = useRef(false);
  useEffect(() => {
    const session = opts.session;
    const me = wallet.publicKey;
    if (!id || !cash || !session || !me) return;
    const tick = async () => {
      if (cashWorking.current) return;
      cashWorking.current = true;
      try {
        const t = tableRef.current;
        if (!t) return;
        const ticket = await client.fetchTicket(base, id, me);
        if (!ticket) return;
        if (ticket.owner.equals(PROGRAM_ID)) {
          if (ticket.done) {
            setCashStep("collecting");
            const lamports = ticket.chipsOut * ticket.chipValue;
            const sig = await sendIxs(base, [await client.cashOutIx(session.publicKey, id, me)], [session]);
            emit("tx", lamports ? `Cashed out ${ticket.chipsOut.toLocaleString("en-US")} chips · ${(lamports / LAMPORTS_PER_SOL).toFixed(4)} SOL to your wallet` : "Left the table", sig, "base");
            setCashedOut({ chips: ticket.chipsOut, lamports, sig });
            setCashStep("idle");
            leaving.current = false;
            await sweep(base, [session], me, emit).catch(() => {});
            return;
          }
          if (leaving.current) return;
          setCashStep("moving");
          const tableInfo = await base.getAccountInfo(tablePda(id));
          if (tableInfo?.owner.equals(PROGRAM_ID)) {
            const sig = await sendIxs(
              base,
              [
                await client.delegateIx(session.publicKey, id, { table: { tableId: id } }),
                await client.delegateIx(session.publicKey, id, { deck: { tableId: id } }),
              ],
              [session],
            );
            emit("tx", "Table and deck delegated to the TEE", sig, "base");
          }
          const sig = await sendIxs(base, await client.delegateTicketIxs(session.publicKey, id, me), [session]);
          emit("tx", "Your chips and sealed hand moved into the TEE", sig, "base");
          setCashStep("seating");
          return;
        }
        // Delegated: sit down as soon as the rollup has it.
        const seated = t.seats.some((s) => s.status !== "empty" && s.player.equals(me));
        if (seated || leaving.current || layerRef.current !== "er") {
          if (seated) setCashStep((s) => (s === "seating" || s === "moving" ? "idle" : s));
          return;
        }
        setCashStep("seating");
        const conn = await teeForKeypair(session);
        const sig = await sendIxs(conn, [await client.takeSeatIx(session.publicKey, id, me, wantSeat.current)], [session]);
        emit("tx", "Sat down · you're dealt in from the next hand", sig, "er");
        setCashStep("idle");
      } catch (e) {
        const known = programError(e);
        if (known?.name === "TableFull") {
          // Every seat went while we were buying in: take the chips back.
          emit("error", "The table filled up before you sat down. Refunding your buy-in…");
          leaving.current = true;
          const conn = await teeForKeypair(session).catch(() => null);
          if (conn) await sendIxs(conn, [await client.standUpIx(session.publicKey, id, me)], [session]).catch(() => {});
        }
        /* otherwise retry on the next tick */
      } finally {
        cashWorking.current = false;
      }
    };
    tick();
    const timer = setInterval(tick, 1500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id?.toString(), cash, opts.session?.publicKey.toBase58(), wallet.publicKey?.toBase58()]);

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
  const hunted = useRef(new Set<string>());
  const awaySince = useRef(new Map<string, number>());
  /** Players this browser stood up; their chips are paid as soon as their ticket is back on Solana. */
  const owed = useRef(new Set<string>());
  useEffect(() => {
    const session = opts.session;
    if (!id || !session) return;
    const timer = setInterval(async () => {
      for (const p of [...owed.current]) {
        try {
          const player = new PublicKey(p);
          const ticket = await client.fetchTicket(base, id, player);
          if (!ticket) {
            owed.current.delete(p);
          } else if (ticket.done && ticket.owner.equals(PROGRAM_ID)) {
            const sig = await sendIxs(base, [await client.cashOutIx(session.publicKey, id, player)], [session]);
            emit("tx", `Paid an absent player's ${ticket.chipsOut.toLocaleString("en-US")} chips to their wallet`, sig, "base");
            owed.current.delete(p);
          }
        } catch {
          /* their own browser or the keeper got there first; retry */
        }
      }
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id?.toString(), opts.session?.publicKey.toBase58()]);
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
        const freerollDue = isFreeroll(t.tableId) && t.seated >= 2 && Date.now() >= freerollStartsAt(t.tableId, FREEROLL_TIME);
        if (t.status === "lobby" && (t.seated === t.maxPlayers || freerollDue)) {
          task = { key: `start-${t.seq}`, label: "Delegating the table to the TEE", run: () => startAndDelegate(base, client, t, signer, emit) };
        } else if (t.status === "finished" && !t.paid) {
          task = {
            key: `settle-${t.seq}`,
            label: "Paying the winners from the vault",
            run: async () => emit("tx", "Prize pool settled on Solana", await sendIxs(base, [await client.settleIx(signer.publicKey, t)], [signer]), "base"),
          };
        } else if (t.status === "settled" && !isFreeroll(t.tableId) && !closed.current.has(t.tableId.toString())) {
          task = {
            key: `close-${t.tableId}`,
            label: "",
            run: async () => {
              // Another player's browser, a spectator or the keeper may have closed it already.
              if (!(await base.getAccountInfo(tablePda(t.tableId), "confirmed"))) {
                closed.current.add(t.tableId.toString());
                return;
              }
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
        const between = t.phase === "idle" || t.phase === "handOver";
        // Cash tables: a broke player gets a moment to rebuy, an away player a
        // minute to come back; then their seat is freed and their chips go home.
        const leaver =
          t.status === "playing" && isCash(t)
            ? t.seats.find((s) => {
                if (s.status === "empty") return false;
                const key = `${s.player.toBase58()}-${s.status === "busted" ? "busted" : "away"}`;
                const flagged = s.status === "busted" || (s.sittingOut && (between || s.status === "waiting"));
                if (!flagged) {
                  awaySince.current.delete(key);
                  return false;
                }
                if (!awaySince.current.has(key)) awaySince.current.set(key, Date.now());
                return Date.now() - awaySince.current.get(key)! > (s.status === "busted" ? 12_000 : 60_000);
              })
            : undefined;
        if (leaver) {
          task = {
            key: `standup-${leaver.player.toBase58()}-${t.seq}`,
            label: "",
            run: async () => {
              await er(`${leaver.status === "busted" ? "Out of chips" : "Away"}: seat ${leaver.index + 1} stood up, chips sent home`, client.standUpIx(signer.publicKey, t.tableId, leaver.player));
              owed.current.add(leaver.player.toBase58());
            },
          };
        } else if (t.status === "playing") {
          const huntKey = `${t.tableId}-${t.handNumber}`;
          if (
            !spectator &&
            t.phase === "handOver" &&
            t.handNumber > 0 &&
            t.community.some((c) => c === 255) &&
            t.rabbit.every((c) => c === 255) &&
            !hunted.current.has(huntKey)
          ) {
            // Hand ended early: turn over what would have come (once; never blocks the next deal).
            task = {
              key: `rabbit-${huntKey}`,
              label: "",
              run: async () => {
                hunted.current.add(huntKey);
                await er("Rabbit hunt · the cards that would have come", client.rabbitHuntIx(signer.publicKey, t.tableId));
              },
            };
          } else if ((t.phase === "idle" || t.phase === "handOver") && now >= t.nextHandAt && (!isCash(t) || dealableCount(t) >= 2)) {
            task = {
              key: `deal-${t.handNumber}`,
              label: "",
              run: async () => {
                if (t.handNumber === 0 && !isCash(t)) await delegateMissingHands(base, client, t, signer, emit);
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
  // Robots' reads on each seat: hands seen and all-ins made (once per hand).
  const reads = useRef<Record<number, Reads>>({});
  const readMarks = useRef<Set<string>>(new Set());
  useEffect(() => {
    const t = view.table;
    if (!t || t.handNumber === 0) return;
    for (const s of t.seats) {
      if (s.status === "empty") continue;
      const handKey = `h-${t.handNumber}-${s.index}`;
      if ((s.status === "active" || s.status === "allIn" || s.status === "folded") && !readMarks.current.has(handKey)) {
        readMarks.current.add(handKey);
        (reads.current[s.index] ??= { hands: 0, shoves: 0 }).hands++;
      }
    }
    const la = t.lastAction;
    const shoveKey = `s-${t.handNumber}-${la.seat}`;
    if (la.kind === "allIn" && la.seat !== 255 && !readMarks.current.has(shoveKey)) {
      readMarks.current.add(shoveKey);
      (reads.current[la.seat] ??= { hands: 0, shoves: 0 }).shoves++;
    }
  }, [view.table?.seq]);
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
        const action = cards ? decideBot(t, seat.index, cards, bot.name, reads.current) : Actions.fold();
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

  // ---- robots: show bluffs and react between hands -----------------------

  const reacted = useRef(-1);
  useEffect(() => {
    const t = view.table;
    if (!t || !id || view.layer !== "er" || t.phase !== "handOver" || reacted.current === t.handNumber) return;
    reacted.current = t.handNumber;
    const mine = opts.bots.filter((b) => t.seats.some((s) => s.status !== "empty" && s.player.equals(b.keypair.publicKey)));
    if (!mine.length) return;
    (async () => {
      let emoted = false;
      for (const bot of mine) {
        const seat = t.seats.find((s) => s.player.equals(bot.keypair.publicKey))!;
        const p = PERSONALITY[bot.name] ?? PERSONALITY.Perisphere;
        const cards = botHands.current[bot.keypair.publicKey.toBase58()];
        try {
          const conn = await teeForKeypair(bot.keypair);
          // Won without a showdown holding air: some robots can't resist showing it.
          if (cards?.hand === t.handNumber && seat.lastWon > 0 && seat.lastScore === 0 && !seat.revealed) {
            const weak = equity(cards.cards, t.community, 1, 200) < 0.45;
            if (Math.random() < (weak ? p.showBluff : p.showBluff / 4)) {
              await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
              await sendIxs(conn, [await client.showHandIx(bot.keypair.publicKey, id, bot.keypair.publicKey)], [bot.keypair]);
            }
          }
          if (!emoted && Math.random() < p.chatty) {
            const big = seat.lastWon >= t.bigBlind * 8;
            const lost = seat.status === "busted" || (seat.lastWon === 0 && seat.totalBet >= t.bigBlind * 6);
            const pool = big ? p.winEmotes : lost ? p.loseEmotes : null;
            if (pool) {
              emoted = true;
              await new Promise((r) => setTimeout(r, 300 + Math.random() * 900));
              // Losers sometimes throw something at the biggest winner; winners sometimes talk.
              const winner = t.seats.filter((x) => x.lastWon > 0 && x.index !== seat.index).sort((a, b) => b.lastWon - a.lastWon)[0];
              const roll = Math.random();
              const code =
                lost && winner && roll < 0.4
                  ? throwCode(roll < 0.25 ? 0 : 3, winner.index) // 🍅 or 💣
                  : big && roll < 0.35
                    ? chatCode(roll < 0.2 ? 4 : 0) // "Ship it!" or "Nice hand!"
                    : pool[Math.floor(Math.random() * pool.length)];
              await sendIxs(conn, [await client.emoteIx(bot.keypair.publicKey, id, code)], [bot.keypair]);
            }
          }
        } catch {
          /* the next hand started first; skip */
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.table?.phase, view.table?.handNumber, view.layer]);

  return {
    join,
    leave,
    act,
    show,
    emote,
    sitIn,
    startNow,
    settleWithWallet,
    busy,
    chainNow,
    buyIn,
    leaveCash,
    leaveAfterHand,
    cancelLeave: () => setLeaveAfterHand(false),
    cashStep,
    cashedOut,
    clearCashedOut: () => setCashedOut(null),
  };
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

interface Personality {
  /** Shown under the robot's name. */
  style: string;
  /** Raises the equity a hand needs before it is played. */
  tight: number;
  /** Chance to raise a strong hand rather than flat call. */
  aggro: number;
  /** Chance to bet or call with nothing. */
  bluff: number;
  /** Extra equity credit when deciding to call (calling stations call light). */
  sticky: number;
  /** Chance to shove instead of a sized raise. */
  shove: number;
  /** Chance to show a bluff after winning uncontested. */
  showBluff: number;
  /** Chance to react after a big pot. */
  chatty: number;
  winEmotes: number[];
  loseEmotes: number[];
}

// Emote codes: 0 👏 1 😂 2 😱 3 🤔 4 😤 5 🫡 6 🔥 7 🃏
export const PERSONALITY: Record<string, Personality> = {
  Elektro: { style: "The machine", tight: 0.05, aggro: 0.6, bluff: 0.12, sticky: 0, shove: 0.05, showBluff: 0.1, chatty: 0.25, winEmotes: [5], loseEmotes: [0, 3] },
  Sparko: { style: "Maniac", tight: -0.12, aggro: 0.9, bluff: 0.28, sticky: 0.04, shove: 0.2, showBluff: 0.7, chatty: 0.7, winEmotes: [1, 6, 7], loseEmotes: [4, 2] },
  Trylon: { style: "The rock", tight: 0.15, aggro: 0.35, bluff: 0.07, sticky: -0.04, shove: 0.02, showBluff: 0, chatty: 0.2, winEmotes: [5, 3], loseEmotes: [3] },
  Perisphere: { style: "Calling station", tight: -0.02, aggro: 0.2, bluff: 0.11, sticky: 0.14, shove: 0.02, showBluff: 0.2, chatty: 0.45, winEmotes: [2, 0], loseEmotes: [2, 1] },
  Futurama: { style: "Gambler", tight: -0.08, aggro: 0.7, bluff: 0.18, sticky: 0.06, shove: 0.45, showBluff: 0.4, chatty: 0.55, winEmotes: [6, 7], loseEmotes: [4, 1] },
};

/** What the robots have seen each opponent do this game: hands played and all-ins. */
export interface Reads {
  hands: number;
  shoves: number;
}

/**
 * Equity-vs-pot-odds bot whose personality bends every threshold. Facing an
 * all-in or a big bet it calls with the equity the price demands, calls
 * lighter against players who keep shoving, and mixes close spots, so
 * "shove every hand" stops printing chips.
 */
export function decideBot(t: TableState, seatIndex: number, cards: number[], name: string, reads: Record<number, Reads> = {}): PlayerAction {
  const p = PERSONALITY[name] ?? PERSONALITY.Perisphere;
  const seat = t.seats[seatIndex];
  const opponents = Math.max(1, t.seats.filter((s) => (s.status === "active" || s.status === "allIn") && s.index !== seatIndex).length);
  const toCall = Math.max(0, t.currentBet - seat.streetBet);
  const pot = t.pot;
  const potOdds = toCall / Math.max(1, pot + toCall);
  const bigDecision = toCall >= seat.stack * 0.35;
  const eq = equity(cards, t.community, opponents, bigDecision ? 900 : 350);
  const strong = eq > 0.62 + p.tight;
  const bluff = Math.random() < p.bluff;
  const raiseTo = (frac: number) => {
    if (Math.random() < p.shove) return Actions.allIn();
    const target = t.currentBet + Math.max(t.minRaise, Math.round((pot + toCall) * frac));
    return target >= seat.streetBet + seat.stack ? Actions.allIn() : Actions.raise(target);
  };
  if (toCall === 0) {
    if ((strong && Math.random() < p.aggro) || bluff) return raiseTo(0.5 + Math.random() * 0.4);
    return Actions.check();
  }
  if (eq > 0.75 + p.tight && Math.random() < p.aggro) return raiseTo(0.7);

  const call = () => (toCall >= seat.stack ? Actions.allIn() : Actions.call());
  if (bigDecision) {
    // Facing an all-in (or close to it): the price sets the equity we need.
    // Against someone who shoves often, their range is wide, so call lighter.
    const shover = t.lastAction.seat !== 255 ? reads[t.lastAction.seat] : undefined;
    const shoveRate = shover && shover.hands >= 3 ? shover.shoves / shover.hands : 0;
    const need = potOdds + p.tight * 0.4 - p.sticky - Math.min(0.06, shoveRate * 0.1);
    if (eq >= need) return call();
    // Close spots are mixed, so folding is never a sure thing.
    if (eq >= need - 0.07 && Math.random() < 0.35 + p.sticky) return call();
    return Actions.fold();
  }
  if (eq + 0.04 + p.sticky >= potOdds + p.tight * 0.5 || (bluff && toCall < seat.stack * 0.2)) return call();
  return Actions.fold();
}
