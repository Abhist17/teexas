"use client";

import { BN } from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { sendIxs, type TableParams, type TableState } from "@teexas/sdk";
import { useCallback, useEffect, useState } from "react";
import { BOT_FUNDING, SESSION_FUNDING } from "./config";
import { getOrCreateSessionKey, rememberTable, saveBots, viewerKey } from "./storage";
import { teeForKeypair } from "./tee";
import { useClient } from "./useTable";

export const BOT_NAMES = ["Elektro", "Sparko", "Trylon", "Perisphere", "Futurama"];

/** Every table on both layers, refreshed every few seconds. */
export function useTables() {
  const { connection: base } = useConnection();
  const client = useClient();
  const [tables, setTables] = useState<TableState[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [onBase, onEr] = await Promise.all([
        client.listTables(base),
        teeForKeypair(viewerKey())
          .then((c) => client.listTables(c))
          .catch(() => [] as TableState[]),
      ]);
      const byAddr = new Map<string, TableState>();
      // Program-owned on Solana means the table is not delegated: Solana is authoritative.
      for (const t of onBase) byAddr.set(t.address.toBase58(), t);
      for (const t of onEr) if (!byAddr.has(t.address.toBase58())) byAddr.set(t.address.toBase58(), t);
      const list = [...byAddr.values()].sort((a, b) => b.tableId.cmp(a.tableId));
      setTables(list);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [base, client]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  return { tables, error, reload: load };
}

export interface CreateOptions {
  maxPlayers: number;
  buyInLamports: number;
  blindIncreaseHands: number;
  turnTime: number;
  startingStack?: number;
  smallBlind?: number;
}

/** Create a table and take the first seat in one wallet signature. */
export function useCreateTable() {
  const { connection: base } = useConnection();
  const wallet = useWallet();
  const client = useClient();

  const params = (o: CreateOptions): TableParams => ({
    buyIn: new BN(o.buyInLamports),
    startingStack: new BN(o.startingStack ?? 1500),
    smallBlind: new BN(o.smallBlind ?? 10),
    blindIncreaseHands: o.blindIncreaseHands,
    turnTime: o.turnTime,
    maxPlayers: o.maxPlayers,
  });

  const create = useCallback(
    async (o: CreateOptions, bots: number = 0) => {
      if (!wallet.publicKey || !wallet.sendTransaction) throw new Error("Connect a wallet first");
      const tableId = new BN(Date.now());
      const id = tableId.toString();
      const session = getOrCreateSessionKey(id, wallet.publicKey);
      const botKeys = Array.from({ length: bots }, (_, i) => ({ name: BOT_NAMES[i], keypair: Keypair.generate() }));
      if (bots) saveBots(id, botKeys);

      const tx = new Transaction().add(
        await client.createTableIx(wallet.publicKey, tableId, params(o)),
        await client.joinTableIx(wallet.publicKey, tableId, session.publicKey),
        SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: session.publicKey, lamports: SESSION_FUNDING }),
        ...botKeys.map((b) =>
          SystemProgram.transfer({ fromPubkey: wallet.publicKey!, toPubkey: b.keypair.publicKey, lamports: BOT_FUNDING }),
        ),
      );
      tx.feePayer = wallet.publicKey;
      const { blockhash, lastValidBlockHeight } = await base.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      const sig = await wallet.sendTransaction(tx, base);
      const res = await base.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (res.value.err) throw new Error(`Creating the table failed: ${JSON.stringify(res.value.err)}`);
      rememberTable(id);

      // Bots buy in with their own keys; each bot is its own session key.
      for (let i = 0; i < botKeys.length; i += 2) {
        const pair = botKeys.slice(i, i + 2);
        await sendIxs(
          base,
          await Promise.all(pair.map((b) => client.joinTableIx(b.keypair.publicKey, tableId, b.keypair.publicKey))),
          pair.map((b) => b.keypair),
        );
      }
      return id;
    },
    [wallet, base, client],
  );

  return { create };
}
