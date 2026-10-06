import { LAMPORTS_PER_SOL, type PublicKey } from "@solana/web3.js";

export const short = (k: PublicKey | string, n = 4) => {
  const s = typeof k === "string" ? k : k.toBase58();
  return `${s.slice(0, n)}…${s.slice(-n)}`;
};

export const sol = (lamports: number, digits = 3) => {
  const v = lamports / LAMPORTS_PER_SOL;
  return `${v.toFixed(digits).replace(/\.?0+$/, "")} SOL`;
};

export const chips = (n: number) => n.toLocaleString("en-US");

/** Table ids are millisecond timestamps; show them like a serial number. */
export const serial = (id: string | number | bigint) => {
  const s = id.toString();
  return `Nº ${s.slice(-7).padStart(7, "0")}`;
};

export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const ALIAS_ADJ = [
  "Brass", "Copper", "Velvet", "Neon", "Chrome", "Ivory", "Cobalt", "Scarlet", "Golden", "Silver",
  "Midnight", "Jade", "Onyx", "Amber", "Pearl", "Crimson", "Emerald", "Sapphire", "Marble", "Gilded",
  "Lucky", "Silent", "Steady", "Bold", "Quiet", "Royal", "Electric", "Atomic", "Streamline", "Deco",
];
const ALIAS_NOUN = [
  "Trylon", "Perisphere", "Futurama", "Pavilion", "Monorail", "Zeppelin", "Rocket", "Dynamo", "Comet", "Turbine",
  "Beacon", "Lantern", "Compass", "Sphinx", "Falcon", "Jaguar", "Fox", "Owl", "Shark", "Ace",
  "Joker", "Gambit", "River", "Bluff", "Kicker", "Jackpot", "Meteor", "Orbit", "Spire", "Atlas",
];

/** A stable, friendly name for a wallet (same on every device, nothing stored). */
export function alias(key: PublicKey | string): string {
  const b = typeof key === "string" ? new TextEncoder().encode(key) : key.toBytes();
  const a = (b[0] * 7 + b[5] * 13 + b[11]) % ALIAS_ADJ.length;
  const n = (b[1] * 11 + b[7] * 3 + b[19]) % ALIAS_NOUN.length;
  return `${ALIAS_ADJ[a]} ${ALIAS_NOUN[n]}`;
}
