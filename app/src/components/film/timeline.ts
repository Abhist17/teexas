/**
 * The film's clock. Visuals and the score both read these times, so every
 * card snap and chip clack lands on its frame. 96 BPM: one bar = 2.5 s.
 */
export const DURATION = 90;
export const FPS = 60;
export const BAR = 2.5;

export const SCENES = {
  hook: [0, 7.5],
  problem: [7.5, 20],
  reveal: [20, 30],
  hand: [30, 55],
  tech: [55, 70],
  montage: [70, 82.5],
  close: [82.5, 90],
} as const;

export const HOOK = { spin: 0.7, land: 3.2, text: 3.8, out: 7.0 };

export const PROBLEM = { a: 7.5, b: 11.5, c: 15.5, end: 20 };

export const REVEAL = { chips: 20.4, formed: 22.5, word: 22.9, tag: 25.0, out: 29.3 };

/** Card indices: suit * 13 + rank (suits c d h s; ranks 2..A). */
export const CARDS = {
  you: [51, 50], // A♠ K♠
  opp1: [11, 23], // K♣ Q♦
  opp2: [33, 20], // 9♥ 9♦, folded and never shown
  board: [24, 44, 39, 7, 49], // K♦ 7♠ 2♠ · 9♣ · Q♠
  winning: [51, 50, 49, 44, 39], // the spade flush
};

export interface Action {
  t: number;
  seat: 0 | 1 | 2;
  label: string;
  chips: number;
}

export const HAND = {
  join: 30.6,
  buyIn: 31.9,
  sessionKey: 32.6,
  shuffle: 34,
  enclave: 34.1,
  deck: 35.2,
  vrf: 35.6,
  entropy: 36.0,
  riffle: 36.8,
  lock: 38.2,
  deal: 39,
  dealt: [39.3, 39.52, 39.74, 39.96, 40.18, 40.4],
  myFlip: 41.0,
  bet: 43,
  actions: [
    { t: 43.2, seat: 2, label: "Raise 60", chips: 60 },
    { t: 43.75, seat: 0, label: "Call 60", chips: 60 },
    { t: 44.3, seat: 1, label: "Call 60", chips: 60 },
    { t: 45.95, seat: 1, label: "Check", chips: 0 },
    { t: 46.35, seat: 2, label: "Bet 120", chips: 120 },
    { t: 46.8, seat: 0, label: "Raise 300", chips: 300 },
    { t: 47.2, seat: 1, label: "Call 300", chips: 300 },
    { t: 47.5, seat: 2, label: "Fold", chips: 0 },
    { t: 48.5, seat: 1, label: "Check", chips: 0 },
    { t: 48.8, seat: 0, label: "Bet 600", chips: 600 },
    { t: 49.05, seat: 1, label: "Call 600", chips: 600 },
  ] as Action[],
  flop: [44.9, 45.15, 45.4],
  turn: 47.8,
  river: 49.3,
  fold: 47.5,
  showdown: 50,
  win: 50.9,
  settle: 53,
  wipe: 53.4,
  paid: 54.0,
  end: 55,
};

export const TECH = { draw: 55.6, pulses: 60, proof: 66, end: 70 };

export const MONTAGE = [70, 72.5, 75, 77.5, 80, 82.5];

export const CLOSE = { cardIn: 82.7, land: 83.6, flip: 84.4, flipped: 85.0, cta: 85.6, out: 89.0 };

/** Sound effects, in film time. The score adds music around them. */
export type Sfx =
  | "whoosh"
  | "snap"
  | "slide"
  | "lock"
  | "scan"
  | "tick"
  | "blip"
  | "clack"
  | "cascade"
  | "chime"
  | "riffle"
  | "flip"
  | "hit"
  | "splat"
  | "sparkle"
  | "register"
  | "riser"
  | "swell"
  | "unlock";

export function sfxEvents(): [number, Sfx][] {
  const ev: [number, Sfx][] = [
    // Hook
    [HOOK.spin, "whoosh"],
    [HOOK.land, "snap"],
    [HOOK.land + 0.02, "slide"],
    // Problem
    [PROBLEM.a + 0.15, "whoosh"],
    [PROBLEM.a + 1.0, "lock"],
    [PROBLEM.a + 1.6, "scan"],
    [PROBLEM.b + 0.1, "whoosh"],
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [PROBLEM.b + 0.9 + i * 0.12, "blip"] as [number, Sfx]),
    [PROBLEM.c + 0.1, "whoosh"],
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => [PROBLEM.c + 0.6 + i * 0.3, "tick"] as [number, Sfx]),
    // Reveal
    [REVEAL.chips - 0.4, "swell"],
    ...Array.from({ length: 12 }, (_, i) => [REVEAL.chips + 0.3 + i * 0.15, "clack"] as [number, Sfx]),
    [REVEAL.formed, "hit"],
    // Hand
    [HAND.join + 0.2, "whoosh"],
    [HAND.buyIn - 0.1, "chime"],
    [HAND.buyIn + 0.9, "clack"],
    [HAND.sessionKey, "unlock"],
    [HAND.enclave, "whoosh"],
    [HAND.enclave + 1.0, "lock"],
    [HAND.deck, "slide"],
    [HAND.vrf + 0.8, "blip"],
    [HAND.entropy + 0.8, "blip"],
    [HAND.riffle, "riffle"],
    [HAND.lock, "lock"],
    ...HAND.dealt.map((t) => [t + 0.2, "snap"] as [number, Sfx]),
    [HAND.myFlip, "flip"],
    ...HAND.actions.map((a) => [a.t, a.chips ? "clack" : a.label === "Fold" ? "slide" : "tick"] as [number, Sfx]),
    ...HAND.flop.map((t) => [t + 0.25, "flip"] as [number, Sfx]),
    [HAND.turn + 0.25, "flip"],
    [HAND.river - 1.6, "riser"],
    [HAND.river + 0.55, "flip"],
    [HAND.showdown + 0.1, "unlock"],
    [HAND.showdown + 0.15, "flip"],
    [HAND.win, "hit"],
    [HAND.settle, "cascade"],
    [HAND.wipe, "whoosh"],
    [HAND.paid + 0.6, "register"],
    // Tech
    [TECH.draw, "whoosh"],
    ...[0, 1, 2, 3, 4].map((i) => [TECH.draw + 0.6 + i * 0.75, "blip"] as [number, Sfx]),
    [TECH.proof, "hit"],
    // Montage
    ...MONTAGE.slice(0, 5).map((t) => [t, "hit"] as [number, Sfx]),
    [MONTAGE[0] + 0.6, "tick"],
    [MONTAGE[0] + 1.6, "clack"],
    [MONTAGE[2] + 0.35, "whoosh"],
    [MONTAGE[2] + 0.95, "splat"],
    [MONTAGE[2] + 1.35, "whoosh"],
    [MONTAGE[2] + 1.95, "sparkle"],
    [MONTAGE[3] + 0.4, "flip"],
    [MONTAGE[3] + 1.2, "flip"],
    [MONTAGE[4] + 0.5, "chime"],
    // Close
    [CLOSE.cardIn, "whoosh"],
    [CLOSE.land, "snap"],
    [CLOSE.flip, "flip"],
    [CLOSE.flipped, "hit"],
    [CLOSE.flipped + 0.1, "sparkle"],
  ];
  return ev.sort((a, b) => a[0] - b[0]);
}
