"use client";

import { BN } from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL, SystemProgram, type Keypair } from "@solana/web3.js";
import { PROGRAM_ID, sendIxs, tablePda } from "@teexas/sdk";
import { useEffect, useState } from "react";
import { getSessionKey, loadBots, myTables } from "./storage";
import { useClient } from "./useTable";

const FEE = 5_000;

/**
 * Returns money left in this browser's table keys (session keys and practice
 * robots) to the wallet once their table is over. Closed tables give back
 * everything; settled tables keep a little so the key can still pay to close
 * the table and refund its rent.
 */
export function useLeftovers() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const client = useClient();
  const [returned, setReturned] = useState(0);

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    (async () => {
      const keys: { table: string; kp: Keypair }[] = [];
      for (const table of myTables()) {
        const session = getSessionKey(table, publicKey);
        if (session) keys.push({ table, kp: session });
        for (const bot of loadBots(table)) keys.push({ table, kp: bot.keypair });
      }
      if (!keys.length) return;
      const accounts = await connection.getMultipleAccountsInfo(keys.map((k) => k.kp.publicKey));
      const funded = keys
        .map((k, i) => ({ ...k, lamports: accounts[i]?.lamports ?? 0 }))
        .filter((k) => k.lamports > 0.003 * LAMPORTS_PER_SOL);
      if (!funded.length) return;

      const tables = [...new Set(funded.map((k) => k.table))];
      const infos = await connection.getMultipleAccountsInfo(tables.map((id) => tablePda(new BN(id))));
      const state = new Map<string, "closed" | "settled" | "open">();
      tables.forEach((id, i) => {
        const info = infos[i];
        if (!info) return state.set(id, "closed");
        if (!info.owner.equals(PROGRAM_ID)) return state.set(id, "open"); // in the rollup
        try {
          const st = client.decodeTable(tablePda(new BN(id)), info.data).status;
          state.set(id, st === "settled" || st === "cancelled" ? "settled" : "open");
        } catch {
          state.set(id, "open"); // an older layout: leave it alone
        }
      });

      let total = 0;
      for (const k of funded) {
        const st = state.get(k.table);
        if (st === "open" || cancelled) continue;
        const keep = st === "closed" ? FEE : 0.002 * LAMPORTS_PER_SOL;
        const amount = k.lamports - keep;
        if (amount <= FEE) continue;
        try {
          await sendIxs(connection, [SystemProgram.transfer({ fromPubkey: k.kp.publicKey, toPubkey: publicKey, lamports: amount })], [k.kp]);
          total += amount;
        } catch {
          /* try again next visit */
        }
      }
      if (total && !cancelled) setReturned(total);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey?.toBase58(), connection]);

  return returned;
}
