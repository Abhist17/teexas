/** Hand evaluation mirrored from programs/teexas/src/poker/eval.rs. */
export const NO_CARD = 255;
export const rank = (c: number) => c % 13;
export const suit = (c: number) => Math.floor(c / 13);

const pack = (cat: number, ranks: number[]) =>
  ranks.slice(0, 5).reduce((s, r, i) => s | (r << (16 - 4 * i)), cat << 20) >>> 0;

function straightHigh(mask: number): number | null {
  const ext = (mask << 1) | ((mask >> 12) & 1);
  for (let top = 13; top >= 4; top--) {
    const w = 0b11111 << (top - 4);
    if ((ext & w) === w) return top - 1;
  }
  return null;
}

const ranksDesc = (mask: number) => {
  const out: number[] = [];
  for (let r = 12; r >= 0; r--) if (mask & (1 << r)) out.push(r);
  return out;
};

export function evaluate(cards: number[]): number {
  const counts = new Array(13).fill(0);
  const suitMasks = [0, 0, 0, 0];
  let rankMask = 0;
  for (const c of cards) {
    if (c === NO_CARD) continue;
    counts[rank(c)]++;
    suitMasks[suit(c)] |= 1 << rank(c);
    rankMask |= 1 << rank(c);
  }
  const flush = suitMasks.find((m) => popcount(m) >= 5);
  if (flush !== undefined) {
    const sf = straightHigh(flush);
    if (sf !== null) return pack(8, [sf]);
  }
  let quads = -1;
  const trips: number[] = [];
  const pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (counts[r] === 4) quads = r;
    else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r);
  }
  if (quads >= 0) return pack(7, [quads, ranksDesc(rankMask & ~(1 << quads))[0] ?? 0]);
  if (trips.length) {
    const pair = trips.length >= 2 ? Math.max(trips[1], pairs[0] ?? 0) : pairs[0];
    if (pair !== undefined) return pack(6, [trips[0], pair]);
  }
  if (flush !== undefined) return pack(5, ranksDesc(flush).slice(0, 5));
  const st = straightHigh(rankMask);
  if (st !== null) return pack(4, [st]);
  if (trips.length === 1) return pack(3, [trips[0], ...ranksDesc(rankMask & ~(1 << trips[0])).slice(0, 2)]);
  if (pairs.length >= 2) {
    const [hi, lo] = pairs;
    return pack(2, [hi, lo, ranksDesc(rankMask & ~(1 << hi) & ~(1 << lo))[0] ?? 0]);
  }
  if (pairs.length === 1) return pack(1, [pairs[0], ...ranksDesc(rankMask & ~(1 << pairs[0])).slice(0, 3)]);
  return pack(0, ranksDesc(rankMask).slice(0, 5));
}

function popcount(n: number) {
  let c = 0;
  while (n) {
    n &= n - 1;
    c++;
  }
  return c;
}

export const CATEGORY_NAMES = [
  "High Card",
  "One Pair",
  "Two Pair",
  "Three of a Kind",
  "Straight",
  "Flush",
  "Full House",
  "Four of a Kind",
  "Straight Flush",
];
export const category = (score: number) => score >>> 20;
export const describe = (score: number) => CATEGORY_NAMES[category(score)] ?? "";

const RANK_WORDS = ["Twos", "Threes", "Fours", "Fives", "Sixes", "Sevens", "Eights", "Nines", "Tens", "Jacks", "Queens", "Kings", "Aces"];
const RANK_ONE = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];

/** "Pair of Kings", "Queen-high Flush", … */
export function describeFull(score: number): string {
  const cat = category(score);
  const r = (i: number) => (score >>> (16 - 4 * i)) & 0xf;
  switch (cat) {
    case 0: return `${RANK_ONE[r(0)]} high`;
    case 1: return `Pair of ${RANK_WORDS[r(0)]}`;
    case 2: return `${RANK_WORDS[r(0)]} & ${RANK_WORDS[r(1)]}`;
    case 3: return `Three ${RANK_WORDS[r(0)]}`;
    case 4: return `${RANK_ONE[r(0)]}-high Straight`;
    case 5: return `${RANK_ONE[r(0)]}-high Flush`;
    case 6: return `${RANK_WORDS[r(0)]} full of ${RANK_WORDS[r(1)]}`;
    case 7: return `Four ${RANK_WORDS[r(0)]}`;
    case 8: return r(0) === 12 ? "Royal Flush" : `${RANK_ONE[r(0)]}-high Straight Flush`;
    default: return "";
  }
}

/** Monte-Carlo win probability against `opponents` random hands. */
export function equity(hole: number[], board: number[], opponents: number, iterations = 400): number {
  const known = new Set([...hole, ...board].filter((c) => c !== NO_CARD));
  const deck: number[] = [];
  for (let c = 0; c < 52; c++) if (!known.has(c)) deck.push(c);
  const boardKnown = board.filter((c) => c !== NO_CARD);
  let score = 0;
  for (let it = 0; it < iterations; it++) {
    // Partial Fisher-Yates over just the cards we need.
    const need = 5 - boardKnown.length + 2 * opponents;
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(Math.random() * (deck.length - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const fullBoard = [...boardKnown, ...deck.slice(0, 5 - boardKnown.length)];
    const mine = evaluate([...hole, ...fullBoard]);
    let best = 0;
    let ties = 0;
    let off = 5 - boardKnown.length;
    let lost = false;
    for (let o = 0; o < opponents; o++) {
      const theirs = evaluate([deck[off], deck[off + 1], ...fullBoard]);
      off += 2;
      if (theirs > mine) {
        lost = true;
        break;
      }
      if (theirs === mine) ties++;
      best = Math.max(best, theirs);
    }
    if (!lost) score += ties ? 1 / (ties + 1) : 1;
  }
  return score / iterations;
}

const RANK_NAME = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];
const RANK_PLURAL = ["Twos", "Threes", "Fours", "Fives", "Sixes", "Sevens", "Eights", "Nines", "Tens", "Jacks", "Queens", "Kings", "Aces"];

/** "Pocket Sixes", "Ace-King suited", "Queen-Nine offsuit". */
export function preflopName(hole: number[]): string {
  if (hole.length < 2 || hole.includes(NO_CARD)) return "";
  const [a, b] = [rank(hole[0]), rank(hole[1])].sort((x, y) => y - x);
  if (a === b) return `Pocket ${RANK_PLURAL[a]}`;
  return `${RANK_NAME[a]}-${RANK_NAME[b]} ${suit(hole[0]) === suit(hole[1]) ? "suited" : "offsuit"}`;
}

/** Name of the best hand the player holds right now (pre-flop or with the board). */
export function currentHandName(hole: number[], board: number[]): string {
  const known = board.filter((c) => c !== NO_CARD);
  if (known.length < 3) return preflopName(hole);
  return describeFull(evaluate([...hole, ...known]));
}

/** The five cards (out of up to seven) that make the best hand. */
export function bestFive(cards: number[]): number[] {
  const cs = cards.filter((c) => c !== NO_CARD);
  if (cs.length <= 5) return cs;
  let best: number[] = cs.slice(0, 5);
  let bestScore = -1;
  const n = cs.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const five = cs.filter((_, k) => k !== i && k !== j);
      if (five.length !== 5) continue;
      const s = evaluate(five);
      if (s > bestScore) {
        bestScore = s;
        best = five;
      }
    }
  if (n === 6) {
    for (let i = 0; i < n; i++) {
      const five = cs.filter((_, k) => k !== i);
      const s = evaluate(five);
      if (s > bestScore) {
        bestScore = s;
        best = five;
      }
    }
  }
  return best;
}
