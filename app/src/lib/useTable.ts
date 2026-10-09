"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { BN } from "@coral-xyz/anchor";
import type { Keypair, PublicKey } from "@solana/web3.js";
import {
  PROGRAM_ID,
  TeexasClient,
  keypairSigner,
  type Signer,
  handPda,
  readonlyProgram,
  tablePda,
  type TableState,
} from "@teexas/sdk";
import { useEffect, useMemo, useRef, useState } from "react";
import { NETWORK } from "./config";
import { teeFor, teeForKeypair } from "./tee";
import { viewerKey } from "./storage";

export type Layer = "loading" | "missing" | "base" | "er";

export interface TableView {
  table: TableState | null;
  layer: Layer;
  /** Hole cards of `me` for the current hand (null if not dealt / not seated). */
  myHand: number[] | null;
  /** Cards shown at the last showdown, by seat. */
  revealed: Record<number, number[]>;
  error: string | null;
}

export function useClient() {
  const { connection } = useConnection();
  return useMemo(() => new TeexasClient(readonlyProgram(connection), NETWORK), [connection]);
}

/**
 * Live view of a table. Reads the base layer to find out where the table
 * lives; while it is delegated, follows it on the TEE rollup (websocket plus
 * polling), and loads the viewer's own hole cards with their session key.
 */
export function useTable(
  tableId: string | null,
  me: { wallet: PublicKey | null; session: Keypair | null; walletSigner?: Signer | null },
): TableView & { refresh: () => void } {
  const { connection: base } = useConnection();
  const client = useClient();
  const [view, setView] = useState<TableView>({
    table: null,
    layer: "loading",
    myHand: null,
    revealed: {},
    error: null,
  });
  const latest = useRef<TableView>(view);
  latest.current = view;
  const tick = useRef(0);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!tableId) return;
    let cancelled = false;
    let subId: number | null = null;
    let subConn: import("@solana/web3.js").Connection | null = null;
    const id = new BN(tableId);
    const address = tablePda(id);
    let layer: Layer = "loading";
    let lastBaseCheck = 0;
    // Consecutive empty reads. RPC nodes occasionally answer null for an
    // account that exists, so one miss must never hide a table.
    let misses = 0;

    const apply = (table: TableState, newLayer: Layer) => {
      if (cancelled) return;
      const prev = latest.current.table;
      const sameHand = prev && prev.handNumber === table.handNumber;
      // Drop stale frames: a poll answered after a newer websocket push, or a
      // last rollup snapshot arriving after the table is back on Solana. `seq`
      // only ever grows (the account keeps it through delegation), so an
      // older frame must never replace a newer one, whatever its layer.
      if (prev && prev.address.equals(table.address) && table.seq < prev.seq) return;
      setView((v) => ({
        ...v,
        table,
        layer: newLayer,
        myHand: sameHand ? v.myHand : null,
        revealed: sameHand ? v.revealed : {},
        error: null,
      }));
    };

    const readBase = async () => {
      const info = await base.getAccountInfo(address, "confirmed");
      lastBaseCheck = Date.now();
      if (!info) {
        misses++;
        const last = latest.current.table;
        // A settled table whose rent was refunded: keep showing the final state.
        if (last && (last.status === "settled" || last.status === "finished") && misses >= 2) {
          layer = "base";
          setView((v) => ({ ...v, layer: "base", table: { ...last, status: "settled", paid: true } }));
          return null;
        }
        // Keep showing a known table through a few empty reads; only a table we
        // have never seen (or one gone for ~10 s) is reported as missing.
        if ((last && misses < 6) || (!last && misses < 3)) return null;
        layer = "missing";
        setView((v) => ({ ...v, layer: "missing", table: null }));
        return null;
      }
      misses = 0;
      if (info.owner.equals(PROGRAM_ID)) {
        layer = "base";
        apply(client.decodeTable(address, info.data), "base");
        return null;
      }
      layer = "er";
      return client.decodeTable(address, info.data);
    };

    const readEr = async () => {
      const conn = await teeForKeypair(viewerKey());
      const info = await conn.getAccountInfo(address, "confirmed");
      if (info) apply(client.decodeTable(address, info.data), "er");
      return conn;
    };

    const loadCards = async () => {
      const t = latest.current.table;
      if (!t || latest.current.layer !== "er") return;
      // Own hand.
      const reader = me.session ? keypairSigner(me.session) : me.walletSigner ?? null;
      if (me.wallet && reader && t.handNumber > 0) {
        const seat = t.seats.find((s) => s.status !== "empty" && s.player.equals(me.wallet!));
        const needs = seat && latest.current.myHand === null && t.phase !== "shuffling";
        if (needs) {
          try {
            const conn = await teeFor(reader);
            const info = await conn.getAccountInfo(handPda(id, me.wallet), "confirmed");
            if (info) {
              const hand = client.decodeHand(info.data);
              if (hand.handNumber === t.handNumber && hand.cards[0] !== 255 && !cancelled) {
                setView((v) => ({ ...v, myHand: hand.cards }));
              }
            }
          } catch {
            /* retry next tick */
          }
        }
      }
      // Hands revealed at showdown are public.
      const toReveal = t.seats.filter(
        (s) => s.revealed && latest.current.revealed[s.index] === undefined,
      );
      if (toReveal.length) {
        const conn = await teeForKeypair(viewerKey());
        const infos = await conn.getMultipleAccountsInfo(toReveal.map((s) => handPda(id, s.player)));
        const next: Record<number, number[]> = {};
        infos.forEach((info, i) => {
          if (!info) return;
          const hand = client.decodeHand(info.data);
          if (hand.handNumber === t.handNumber) next[toReveal[i].index] = hand.cards;
        });
        if (Object.keys(next).length && !cancelled) {
          setView((v) => ({ ...v, revealed: { ...v.revealed, ...next } }));
        }
      }
    };

    const loop = async () => {
      while (!cancelled) {
        tick.current++;
        try {
          if (layer !== "er" || Date.now() - lastBaseCheck > 4000) {
            const delegated = await readBase();
            if (delegated && latest.current.table === null) apply(delegated, "er");
          }
          if (layer === "er") {
            const conn = await readEr();
            if (subId === null && conn) {
              subConn = conn;
              subId = conn.onAccountChange(
                address,
                (acc) => {
                  try {
                    apply(client.decodeTable(address, acc.data), "er");
                  } catch {
                    /* ignore malformed frames */
                  }
                },
                { commitment: "confirmed" },
              );
            }
            await loadCards();
          }
        } catch (e) {
          if (!cancelled) setView((v) => ({ ...v, error: (e as Error).message }));
        }
        const playing = latest.current.table?.status === "playing";
        const wait = layer === "er" && playing ? 650 : misses > 0 && layer !== "missing" ? 900 : layer === "missing" ? 4000 : 1800;
        await new Promise((r) => setTimeout(r, wait));
      }
    };
    loop();
    return () => {
      cancelled = true;
      if (subConn && subId !== null) subConn.removeAccountChangeListener(subId).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId, base, client, me.wallet?.toBase58(), me.session?.publicKey.toBase58(), !!me.walletSigner, nonce]);

  return { ...view, refresh: () => setNonce((n) => n + 1) };
}
