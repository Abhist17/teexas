import { keypairSigner, teeConnection, type Signer } from "@teexas/sdk";
import type { Connection, Keypair } from "@solana/web3.js";
import { NETWORK } from "./config";

type Entry = { conn: Promise<Connection>; expiresAt: number; token?: string };
const cache = new Map<string, Entry>();

/** The read token issued to `pubkey`, if one has been fetched this session. */
export const cachedToken = (pubkey: string) => cache.get(pubkey)?.token;

/** Authenticated TEE connection for `signer`, cached until the token expires. */
export function teeFor(signer: Signer): Promise<Connection> {
  const id = signer.publicKey.toBase58();
  const hit = cache.get(id);
  if (hit && hit.expiresAt - Date.now() > 60_000) return hit.conn;
  const entry: Entry = { conn: Promise.resolve(null as unknown as Connection), expiresAt: Infinity };
  entry.conn = teeConnection(NETWORK, signer)
    .then(({ connection, expiresAt, token }) => {
      entry.expiresAt = expiresAt > 1e12 ? expiresAt : expiresAt * 1000;
      entry.token = token;
      return connection;
    })
    .catch((e) => {
      cache.delete(id);
      throw e;
    });
  cache.set(id, entry);
  return entry.conn;
}

export const teeForKeypair = (kp: Keypair) => teeFor(keypairSigner(kp));
