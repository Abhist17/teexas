import { ordinal, serial } from "./format";

/** A finished game, as carried in a share link (`/r?...`) and its card image. */
export interface ShareResult {
  place: number;
  players: number;
  hands: number;
  name: string;
  tableId: string;
  /** Lamports paid to this player. */
  won: number;
  practice: boolean;
}

export function shareQuery(r: ShareResult) {
  const q = new URLSearchParams({
    p: String(r.place),
    n: String(r.players),
    h: String(r.hands),
    who: r.name,
    t: r.tableId,
  });
  if (r.won) q.set("w", String(r.won));
  if (r.practice) q.set("bots", "1");
  return q.toString();
}

const int = (v: string | null, lo: number, hi: number, d: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/** Parse and clamp share parameters (they come from anyone's URL). */
export function cardParams(q: URLSearchParams) {
  const players = int(q.get("n"), 2, 6, 2);
  const place = int(q.get("p"), 1, players, 1);
  const tableId = (q.get("t") ?? "").replace(/\D/g, "").slice(0, 16) || "0";
  const won = int(q.get("w"), 0, 1e12, 0);
  return {
    place,
    players,
    hands: int(q.get("h"), 1, 9999, 1),
    name: (q.get("who") ?? "A player").replace(/[^\p{L}\p{N} '.-]/gu, "").slice(0, 28) || "A player",
    serial: serial(tableId),
    seed: Number(tableId.slice(-4)) || 7,
    won,
    wonSol: (won / 1e9).toFixed(4).replace(/\.?0+$/, ""),
    practice: q.get("bots") === "1",
  };
}

export const placeLine = (place: number, players: number) => `${ordinal(place)} of ${players}`;

/** The post text for X. */
export function shareText(r: ShareResult) {
  const field = r.practice ? `${r.players - 1} robot${r.players > 2 ? "s" : ""}` : `${r.players - 1} other player${r.players > 2 ? "s" : ""}`;
  const head =
    r.place === 1
      ? `I just won a Teexas table against ${field} 🂡`
      : `${ordinal(r.place)} of ${r.players} at a Teexas table 🂡`;
  return `${head}\n\n${r.hands} hands, and nobody saw my cards. Not even the house.\n\nPoker dealt inside a TEE on Solana · @teexas_`;
}

export function tweetUrl(r: ShareResult, origin: string) {
  const url = `${origin}/r?${shareQuery(r)}`;
  return `https://x.com/intent/post?text=${encodeURIComponent(shareText(r))}&url=${encodeURIComponent(url)}`;
}
