/**
 * Browser-held keys. Session keys can only act at one table and can never
 * move a player's funds, so keeping them in localStorage is acceptable.
 */
import { Keypair, type PublicKey } from "@solana/web3.js";
import { NETWORK } from "./config";

const ns = (k: string) => `teexas:${NETWORK}:${k}`;
const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

const loadKeypair = (key: string): Keypair | null =>
  safe(() => {
    const raw = window.localStorage.getItem(key);
    return raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))) : null;
  }, null);

const saveKeypair = (key: string, kp: Keypair) =>
  safe(() => window.localStorage.setItem(key, JSON.stringify(Array.from(kp.secretKey))), undefined);

export function getSessionKey(tableId: string, wallet: PublicKey) {
  return loadKeypair(ns(`session:${tableId}:${wallet.toBase58()}`));
}

export function getOrCreateSessionKey(tableId: string, wallet: PublicKey) {
  const existing = getSessionKey(tableId, wallet);
  if (existing) return existing;
  const kp = Keypair.generate();
  saveKeypair(ns(`session:${tableId}:${wallet.toBase58()}`), kp);
  return kp;
}

/** Throwaway identity used only to obtain a TEE read token as a spectator. */
export function viewerKey(): Keypair {
  const key = ns("viewer");
  const existing = safe(() => {
    const raw = window.sessionStorage.getItem(key);
    return raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))) : null;
  }, null);
  if (existing) return existing;
  const kp = Keypair.generate();
  safe(() => window.sessionStorage.setItem(key, JSON.stringify(Array.from(kp.secretKey))), undefined);
  return kp;
}

export interface BotRecord {
  name: string;
  secret: number[];
}

export function saveBots(tableId: string, bots: { name: string; keypair: Keypair }[]) {
  const records: BotRecord[] = bots.map((b) => ({ name: b.name, secret: Array.from(b.keypair.secretKey) }));
  safe(() => window.localStorage.setItem(ns(`bots:${tableId}`), JSON.stringify(records)), undefined);
}

export function loadBots(tableId: string): { name: string; keypair: Keypair }[] {
  return safe(() => {
    const raw = window.localStorage.getItem(ns(`bots:${tableId}`));
    if (!raw) return [];
    return (JSON.parse(raw) as BotRecord[]).map((r) => ({
      name: r.name,
      keypair: Keypair.fromSecretKey(Uint8Array.from(r.secret)),
    }));
  }, []);
}

export function rememberTable(tableId: string) {
  const list = myTables().filter((t) => t !== tableId);
  list.unshift(tableId);
  safe(() => window.localStorage.setItem(ns("tables"), JSON.stringify(list.slice(0, 30))), undefined);
}

export function myTables(): string[] {
  return safe(() => JSON.parse(window.localStorage.getItem(ns("tables")) ?? "[]") as string[], []);
}

export function getNickname(wallet: string): string | null {
  return safe(() => window.localStorage.getItem(ns(`nick:${wallet}`)), null);
}

export function setNickname(wallet: string, nick: string) {
  safe(() => window.localStorage.setItem(ns(`nick:${wallet}`), nick.slice(0, 18)), undefined);
}
