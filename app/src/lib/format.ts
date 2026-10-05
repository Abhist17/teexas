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
